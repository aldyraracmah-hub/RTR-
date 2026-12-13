-- RTR — Ramz Tour Rentcar : skema database PostgreSQL (>= 13)
CREATE EXTENSION IF NOT EXISTS btree_gist;  -- dibutuhkan agar DB bisa MENOLAK jadwal bentrok

CREATE TYPE user_role         AS ENUM ('owner', 'admin');
CREATE TYPE transmission_type AS ENUM ('manual', 'automatic');
CREATE TYPE unit_status       AS ENUM ('active', 'maintenance', 'retired');
CREATE TYPE service_type      AS ENUM ('self_drive', 'with_driver');   -- lepas kunci / dengan sopir
CREATE TYPE trip_area         AS ENUM ('in_city', 'out_city');         -- dalam kota / luar kota
CREATE TYPE price_unit        AS ENUM ('per_day', 'per_trip');
CREATE TYPE booking_kind      AS ENUM ('rental', 'block');             -- sewa asli / blok kalender (servis dll)
CREATE TYPE booking_status    AS ENUM ('pending', 'confirmed', 'ongoing', 'completed', 'cancelled');

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$ LANGUAGE plpgsql;

-- ───────────── AKUN STAFF (pemilik + admin). Penyewa TIDAK punya akun. ─────────────
CREATE TABLE users (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username             text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_.]{3,30}$'),
  full_name            text NOT NULL,
  password_hash        text NOT NULL,
  role                 user_role NOT NULL,
  is_active            boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  failed_attempts      int NOT NULL DEFAULT 0,
  locked_until         timestamptz,
  token_version        int NOT NULL DEFAULT 0,      -- naikkan untuk mencabut semua sesi login
  last_login_at        timestamptz,
  created_by           bigint REFERENCES users(id),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_single_owner ON users (role) WHERE role = 'owner';  -- hanya boleh 1 pemilik
CREATE TRIGGER trg_users_upd BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ───────────── KATALOG ─────────────
CREATE TABLE car_models (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug            text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name            text NOT NULL,
  category        text NOT NULL,
  seats           int  NOT NULL CHECK (seats > 0),
  fuel            text NOT NULL DEFAULT 'Bensin',
  base_price      numeric(12,0) CHECK (base_price IS NULL OR base_price >= 0),  -- NULL = "hubungi kami"
  price_unit      price_unit NOT NULL DEFAULT 'per_day',
  driver_required boolean NOT NULL DEFAULT false,   -- Hiace: wajib supir
  driver_included boolean NOT NULL DEFAULT false,   -- harga sudah termasuk supir + BBM
  image_url       text,
  tag             text,
  description     text,
  features        text[] NOT NULL DEFAULT '{}',
  extra_terms     text,                              -- syarat tambahan khusus mobil ini
  is_published    boolean NOT NULL DEFAULT true,
  sort_order      int NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_models_upd BEFORE UPDATE ON car_models FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Satu baris = satu unit fisik. "Tambah/kurangi mobil" = tambah/pensiunkan unit.
CREATE TABLE car_units (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  model_id     bigint NOT NULL REFERENCES car_models(id),
  label        text NOT NULL UNIQUE,                 -- mis. CALYA-M-1
  transmission transmission_type NOT NULL,
  plate_number text,
  color        text,
  status       unit_status NOT NULL DEFAULT 'active',
  notes        text,
  retired_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX car_units_plate_uq ON car_units (upper(plate_number)) WHERE plate_number IS NOT NULL;
CREATE INDEX car_units_model_idx ON car_units (model_id, status);

CREATE TABLE drivers (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL UNIQUE,
  phone      text,
  is_active  boolean NOT NULL DEFAULT true,
  notes      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────── HARGA & SYARAT (bisa diubah pemilik, tanpa coding) ─────────────
CREATE TABLE driver_fees (                       -- tambahan biaya supir per hari
  area        trip_area PRIMARY KEY,
  fee_per_day numeric(12,0) NOT NULL CHECK (fee_per_day >= 0)
);

CREATE TABLE service_terms (
  service           service_type PRIMARY KEY,
  title             text NOT NULL,
  duration_hours    int  NOT NULL,
  requirements      text[] NOT NULL DEFAULT '{}',
  deposit_amount    numeric(12,0),               -- deposit bila tidak ada motor (isi oleh pemilik)
  late_fee_per_hour numeric(12,0),               -- denda keterlambatan (isi oleh pemilik)
  penalty_notes     text
);

CREATE TABLE site_settings (
  key   text PRIMARY KEY,
  value text NOT NULL DEFAULT ''
);

-- ───────────── BOOKING & KALENDER ─────────────
CREATE TABLE bookings (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind           booking_kind   NOT NULL DEFAULT 'rental',
  unit_id        bigint NOT NULL REFERENCES car_units(id),
  driver_id      bigint REFERENCES drivers(id),
  service        service_type,
  area           trip_area,
  start_date     date NOT NULL,
  end_date       date NOT NULL,                  -- inklusif (tanggal terakhir dipakai)
  period         daterange GENERATED ALWAYS AS (daterange(start_date, end_date + 1, '[)')) STORED,
  days           int GENERATED ALWAYS AS (end_date - start_date + 1) STORED,
  status         booking_status NOT NULL DEFAULT 'pending',
  customer_name  text,
  customer_phone text,
  customer_nik   text,
  collateral     text CHECK (collateral IN ('motor', 'deposit')),   -- jaminan lepas kunci
  rental_amount  numeric(12,0) NOT NULL DEFAULT 0 CHECK (rental_amount >= 0),
  driver_amount  numeric(12,0) NOT NULL DEFAULT 0 CHECK (driver_amount >= 0),
  discount       numeric(12,0) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total_price    numeric(12,0) GENERATED ALWAYS AS (rental_amount + driver_amount - discount) STORED,
  paid_amount    numeric(12,0) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  driver_payout  numeric(12,0) NOT NULL DEFAULT 0 CHECK (driver_payout >= 0),  -- upah supir (khusus pemilik)
  notes          text,
  created_by     bigint REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date),
  CHECK (kind = 'block' OR (customer_name IS NOT NULL AND customer_phone IS NOT NULL AND service IS NOT NULL)),
  CHECK (service IS DISTINCT FROM 'self_drive' OR driver_id IS NULL),
  CHECK (kind = 'block' OR service <> 'with_driver' OR driver_id IS NOT NULL OR status IN ('pending', 'cancelled')),
  -- Satu unit tidak boleh dipakai 2 booking pada tanggal yang beririsan.
  CONSTRAINT bookings_unit_no_overlap
    EXCLUDE USING gist (unit_id WITH =, period WITH &&) WHERE (status <> 'cancelled'),
  -- Satu supir tidak boleh bertugas di 2 booking pada tanggal yang beririsan.
  CONSTRAINT bookings_driver_no_overlap
    EXCLUDE USING gist (driver_id WITH =, period WITH &&) WHERE (status <> 'cancelled' AND driver_id IS NOT NULL)
);
CREATE INDEX bookings_period_idx ON bookings USING gist (period);
CREATE INDEX bookings_status_idx ON bookings (status, start_date);
CREATE TRIGGER trg_bookings_upd BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Mobil yang driver_required (Hiace) tidak boleh disewa lepas kunci.
CREATE OR REPLACE FUNCTION enforce_driver_required() RETURNS trigger AS $$
DECLARE req boolean;
BEGIN
  IF NEW.kind = 'rental' THEN
    SELECT m.driver_required INTO req FROM car_units u JOIN car_models m ON m.id = u.model_id WHERE u.id = NEW.unit_id;
    IF req AND NEW.service IS DISTINCT FROM 'with_driver' THEN
      RAISE EXCEPTION 'Unit ini wajib memakai supir' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_bookings_driver_req BEFORE INSERT OR UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION enforce_driver_required();

-- ───────────── KEUANGAN (khusus pemilik) ─────────────
CREATE TABLE expenses (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unit_id      bigint REFERENCES car_units(id),
  category     text NOT NULL CHECK (category IN ('bbm', 'servis', 'cuci', 'pajak_asuransi', 'denda', 'lainnya')),
  amount       numeric(12,0) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL DEFAULT current_date,
  description  text,
  created_by   bigint REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ───────────── KONTEN WEBSITE ─────────────
CREATE TABLE testimonials (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  author_name  text NOT NULL,
  rating       int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      text NOT NULL,
  photo_url    text,
  is_published boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE gallery_photos (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  image_url    text NOT NULL,
  caption      text,
  sort_order   int NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ───────────── AUDIT ─────────────
CREATE TABLE audit_logs (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint REFERENCES users(id),
  action     text NOT NULL,
  entity     text,
  entity_id  text,
  details    jsonb NOT NULL DEFAULT '{}',
  ip         text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
