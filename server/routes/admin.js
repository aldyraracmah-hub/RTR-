// Panel staff: bisa diakses OWNER dan ADMIN.
//  - Admin : tambah/kurangi mobil (unit), booking manual, kalender (blokir tanggal), konten.
//  - Harga & data keuangan TIDAK bisa diubah/dilihat admin.
import { Router } from "express";
import { z } from "zod";
import { pool, tx } from "../db.js";
import { staff } from "../middleware.js";
import { HttpError, audit, dayCount, intParam, maskNik, wrap } from "../utils.js";
import * as S from "../schemas.js";
import { calcQuote, loadFees } from "../services/pricing.js";
import multer from "multer";
import { config } from "../config.js";
import { FOLDERS, uploadImage } from "../storage.js";
import { mountCrud } from "./crud.js";

const r = Router();

// ───────────────────────── UPLOAD FOTO (Supabase Storage) ─────────────────────────
// Browser kirim file -> backend validasi (tipe & ukuran) -> simpan ke Supabase -> balikkan URL publik.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.uploadMaxMb * 1024 * 1024, files: 1 } });

r.post("/uploads", ...staff, upload.single("file"), wrap(async (req, res) => {
  const folder = z.enum(FOLDERS).parse(req.body?.folder ?? "cars");
  if (!req.file) throw new HttpError(400, "Pilih file foto terlebih dahulu");
  const out = await uploadImage(req.file.buffer, folder);
  await audit(req, "upload_image", "storage", out.path);
  res.status(201).json({ data: { url: out.url, path: out.path } });
}));

// ───────────────────────── MODEL & UNIT MOBIL ─────────────────────────
const PRICE_KEYS = ["base_price", "price_unit", "driver_required", "driver_included"];
const modelSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(60),
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(50),
  seats: z.number().int().min(1).max(60),
  fuel: z.string().max(30),
  image_url: z.string().max(500).nullable(),
  tag: z.string().max(50).nullable(),
  description: z.string().max(1000).nullable(),
  features: z.array(z.string().max(100)).max(20),
  extra_terms: z.string().max(2000).nullable(),
  is_published: z.boolean(),
  sort_order: z.number().int(),
  base_price: z.number().int().min(0).nullable(),       // owner saja
  price_unit: z.enum(["per_day", "per_trip"]),          // owner saja
  driver_required: z.boolean(),                         // owner saja
  driver_included: z.boolean()                          // owner saja
}).partial();

const guardPrice = (req, d) => {
  if (req.user.role !== "owner" && PRICE_KEYS.some((k) => d[k] !== undefined)) {
    throw new HttpError(403, "Hanya pemilik yang boleh mengubah harga / aturan sopir", "FORBIDDEN");
  }
};

r.get("/car-models", ...staff, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT m.*,
       COALESCE(json_agg(json_build_object('id',u.id,'label',u.label,'transmission',u.transmission,'plate_number',u.plate_number,
                'color',u.color,'status',u.status,'notes',u.notes) ORDER BY u.id) FILTER (WHERE u.id IS NOT NULL), '[]') AS units
     FROM car_models m LEFT JOIN car_units u ON u.model_id = m.id GROUP BY m.id ORDER BY m.sort_order, m.id`);
  res.json({ data: rows });
}));

// Menambah unit fisik. Dipakai tombol "+ Tambah mobil" dan saat membuat model baru.
async function insertUnits(c, modelId, { transmission, quantity = 1, plate_number, color, notes }) {
  const { rows: [m] } = await c.query("SELECT slug FROM car_models WHERE id = $1", [modelId]);
  if (!m) throw new HttpError(404, "Model tidak ditemukan");
  const { rows: [{ n }] } = await c.query("SELECT count(*)::int AS n FROM car_units WHERE model_id = $1 AND transmission = $2", [modelId, transmission]);
  const out = [];
  for (let i = 1; i <= quantity; i++) {
    const label = `${m.slug.toUpperCase()}-${transmission === "manual" ? "M" : "A"}-${n + i}`;
    const { rows: [u] } = await c.query(
      "INSERT INTO car_units (model_id, label, transmission, plate_number, color, notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
      [modelId, label, transmission, plate_number ?? null, color ?? null, notes ?? null]);
    out.push(u);
  }
  return out;
}

// Mobil baru (model + foto + stok awal). Mobil baru baru tampil di website setelah punya minimal 1 unit aktif.
r.post("/car-models", ...staff, wrap(async (req, res) => {
  const { initial_units, ...d } = modelSchema
    .required({ slug: true, name: true, category: true, seats: true })
    .extend({ initial_units: z.object({ transmission: S.transmission, quantity: z.number().int().min(1).max(20).default(1) }).optional() })
    .parse(req.body);
  guardPrice(req, d);
  const row = await tx(async (c) => {
    if (d.sort_order === undefined) d.sort_order = (await c.query("SELECT COALESCE(max(sort_order), 0) + 1 AS n FROM car_models")).rows[0].n;   // mobil baru tampil paling akhir
    const keys = Object.keys(d);
    const { rows: [m] } = await c.query(
      `INSERT INTO car_models (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`, keys.map((k) => d[k]));
    if (initial_units) m.units = await insertUnits(c, m.id, initial_units); else m.units = [];
    await audit(req, "create_car_model", "car_models", m.id, { slug: d.slug, units: initial_units?.quantity ?? 0 }, c);
    return m;
  });
  res.status(201).json({ data: row });
}));

r.patch("/car-models/:id", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const d = modelSchema.parse(req.body);
  guardPrice(req, d);
  const keys = Object.keys(d).filter((k) => d[k] !== undefined);
  if (!keys.length) throw new HttpError(400, "Tidak ada data yang diubah");
  const { rows: [row] } = await pool.query(
    `UPDATE car_models SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(",")} WHERE id = $${keys.length + 1} RETURNING *`,
    [...keys.map((k) => d[k]), id]);
  if (!row) throw new HttpError(404, "Model tidak ditemukan");
  await audit(req, "update_car_model", "car_models", id, d);
  res.json({ data: row });
}));

// Tambah mobil (unit fisik). quantity untuk menambah beberapa sekaligus.
r.post("/car-models/:id/units", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const b = z.object({
    transmission: S.transmission,
    quantity: z.number().int().min(1).max(20).default(1),
    plate_number: z.string().trim().max(15).optional(),
    color: z.string().max(30).optional(),
    notes: z.string().max(300).optional()
  }).refine((v) => v.quantity === 1 || !v.plate_number, "Plat nomor hanya boleh untuk quantity = 1").parse(req.body);

  const created = await tx(async (c) => {
    const out = await insertUnits(c, id, b);
    await audit(req, "add_units", "car_models", id, { transmission: b.transmission, quantity: b.quantity }, c);
    return out;
  });
  res.status(201).json({ data: created });
}));

r.patch("/units/:id", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const d = z.object({
    status: z.enum(["active", "maintenance"]),    // pensiun lewat DELETE
    plate_number: z.string().trim().max(15).nullable(),
    color: z.string().max(30).nullable(),
    notes: z.string().max(300).nullable()
  }).partial().parse(req.body);
  const keys = Object.keys(d).filter((k) => d[k] !== undefined);
  if (!keys.length) throw new HttpError(400, "Tidak ada data yang diubah");
  const { rows: [u] } = await pool.query(
    `UPDATE car_units SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(",")} WHERE id = $${keys.length + 1} AND status <> 'retired' RETURNING *`,
    [...keys.map((k) => d[k]), id]);
  if (!u) throw new HttpError(404, "Unit tidak ditemukan / sudah dipensiunkan");
  await audit(req, "update_unit", "car_units", id, d);
  res.json({ data: u });
}));

// Kurangi mobil: dihapus bila belum pernah dipakai, selain itu dipensiunkan (riwayat & laporan tetap utuh).
r.delete("/units/:id", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const out = await tx(async (c) => {
    const { rows: [u] } = await c.query("SELECT id, label, status FROM car_units WHERE id = $1 FOR UPDATE", [id]);
    if (!u) throw new HttpError(404, "Unit tidak ditemukan");
    const { rows: future } = await c.query(
      "SELECT id, start_date, end_date FROM bookings WHERE unit_id = $1 AND status <> 'cancelled' AND end_date >= current_date ORDER BY start_date", [id]);
    if (future.length) throw new HttpError(409, `Unit masih punya ${future.length} jadwal aktif/mendatang. Batalkan atau pindahkan dulu.`, "HAS_FUTURE_BOOKINGS");
    const { rows: [{ n }] } = await c.query("SELECT count(*)::int AS n FROM bookings WHERE unit_id = $1", [id]);
    let result;
    if (n === 0) { await c.query("DELETE FROM car_units WHERE id = $1", [id]); result = "deleted"; }
    else { await c.query("UPDATE car_units SET status = 'retired', retired_at = now() WHERE id = $1", [id]); result = "retired"; }
    await audit(req, `unit_${result}`, "car_units", id, { label: u.label }, c);
    return result;
  });
  res.json({ ok: true, result: out });
}));

// ───────────────────────── SOPIR (admin hanya melihat) ─────────────────────────
r.get("/drivers", ...staff, wrap(async (req, res) => {
  const q = z.object({ start_date: S.dateStr.optional(), end_date: S.dateStr.optional() }).parse(req.query);
  const free = q.start_date && q.end_date;
  const { rows } = await pool.query(
    `SELECT d.id, d.name, d.phone, d.photo_url, d.is_active,
       ${free ? `NOT EXISTS (SELECT 1 FROM bookings b WHERE b.driver_id = d.id AND b.status <> 'cancelled'
                  AND b.period && daterange($1::date, $2::date + 1, '[)'))` : "NULL::boolean"} AS is_free
     FROM drivers d WHERE d.is_active ORDER BY d.name`, free ? [q.start_date, q.end_date] : []);
  res.json({ data: rows });
}));

// ───────────────────────── BOOKING MANUAL ─────────────────────────
const BOOKING_SELECT = `
  SELECT b.id, b.kind, b.status, b.service, b.area, b.start_date, b.end_date, b.days, b.driver_shifts,
         b.customer_name, b.customer_phone, b.customer_nik, b.collateral,
         b.rental_amount, b.driver_amount, b.discount, b.total_price, b.paid_amount, b.driver_payout, b.notes, b.created_at,
         u.id AS unit_id, u.label AS unit_label, u.transmission, m.id AS model_id, m.name AS model_name, m.slug AS model_slug,
         d.id AS driver_id, d.name AS driver_name
  FROM bookings b JOIN car_units u ON u.id = b.unit_id JOIN car_models m ON m.id = u.model_id
  LEFT JOIN drivers d ON d.id = b.driver_id`;

// Admin tidak melihat upah sopir; NIK disamarkan di daftar.
const shape = (row, user, { revealNik = false } = {}) => {
  const o = { ...row };
  if (!revealNik) o.customer_nik = maskNik(o.customer_nik);
  if (user.role !== "owner") delete o.driver_payout;
  return o;
};

r.get("/bookings", ...staff, wrap(async (req, res) => {
  const q = z.object({
    status: S.bookingStatus.optional(), kind: z.enum(["rental", "block"]).optional(),
    from: S.dateStr.optional(), to: S.dateStr.optional(), unit_id: z.coerce.number().int().optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(30)
  }).parse(req.query);
  const p = [], add = (v) => (p.push(v), `$${p.length}`), w = [];
  if (q.status) w.push(`b.status = ${add(q.status)}`);
  if (q.kind) w.push(`b.kind = ${add(q.kind)}`);
  if (q.unit_id) w.push(`b.unit_id = ${add(q.unit_id)}`);
  if (q.from) w.push(`b.end_date >= ${add(q.from)}`);
  if (q.to) w.push(`b.start_date <= ${add(q.to)}`);
  const { rows } = await pool.query(
    `${BOOKING_SELECT} ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY b.start_date DESC, b.id DESC LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`, p);
  res.json({ data: rows.map((x) => shape(x, req.user)), page: q.page });
}));

r.get("/bookings/:id", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const { rows: [row] } = await pool.query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
  if (!row) throw new HttpError(404, "Booking tidak ditemukan");
  if (row.customer_nik) await audit(req, "view_nik", "bookings", id);   // akses data sensitif tercatat
  res.json({ data: shape(row, req.user, { revealNik: true }) });
}));

const bookingBody = z.object({
  unit_id: S.id.optional(),                                // pilih unit tertentu...
  model_slug: z.string().optional(),                       // ...atau biarkan sistem memilih unit kosong
  transmission: S.transmission.optional(),
  driver_id: S.id.nullable().optional(),
  service: S.service, area: S.area.optional(),
  driver_shifts: z.number().int().min(1).max(60).optional(),   // paket sopir 12 jam; default = jumlah hari
  start_date: S.dateStr, end_date: S.dateStr,
  customer_name: z.string().trim().min(2).max(100),
  customer_phone: S.phone,
  customer_nik: S.nik.optional(),
  collateral: z.enum(["motor", "deposit"]).optional(),
  discount: S.rupiahInt.default(0),
  paid_amount: S.rupiahInt.default(0),
  rental_amount: S.rupiahInt.optional(),                   // override harga: owner, atau mobil tanpa harga (Hiace)
  driver_payout: S.rupiahInt.optional(),                   // owner saja
  status: S.bookingStatus.default("confirmed"),
  notes: z.string().max(500).optional()
}).refine(S.rangeOk, { message: "end_date harus >= start_date" })
  .refine((v) => v.unit_id || v.model_slug, { message: "Isi unit_id atau model_slug" })
  .refine((v) => v.service !== "with_driver" || v.customer_nik, { message: "NIK KTP wajib untuk sewa dengan sopir", path: ["customer_nik"] })
  .refine((v) => v.service !== "self_drive" || v.collateral, { message: "Jaminan (motor / deposit) wajib untuk lepas kunci", path: ["collateral"] });

async function pickUnit(c, b) {
  if (b.unit_id) {
    const { rows: [u] } = await c.query(
      `SELECT m.*, u.id AS unit_id, u.status AS unit_status FROM car_units u JOIN car_models m ON m.id = u.model_id WHERE u.id = $1`, [b.unit_id]);
    if (!u) throw new HttpError(404, "Unit tidak ditemukan");
    return u;
  }
  const { rows: [u] } = await c.query(
    `SELECT m.*, u.id AS unit_id, u.status AS unit_status FROM car_units u JOIN car_models m ON m.id = u.model_id
     WHERE m.slug = $1 AND u.status = 'active' AND ($4::transmission_type IS NULL OR u.transmission = $4)
       AND NOT EXISTS (SELECT 1 FROM bookings x WHERE x.unit_id = u.id AND x.status <> 'cancelled' AND x.period && daterange($2::date, $3::date + 1, '[)'))
     ORDER BY u.id LIMIT 1`, [b.model_slug, b.start_date, b.end_date, b.transmission ?? null]);
  if (!u) throw new HttpError(409, "Tidak ada unit kosong pada tanggal tersebut", "NO_UNIT_AVAILABLE");
  return u;
}

async function assertDriver(c, driverId) {
  if (driverId == null) return;
  const { rows: [d] } = await c.query("SELECT is_active FROM drivers WHERE id = $1", [driverId]);
  if (!d || !d.is_active) throw new HttpError(400, "Sopir tidak ditemukan / nonaktif");
}

function resolveAmounts({ quote, override, user, existing }) {
  if (override != null) {
    if (user.role !== "owner" && !quote.price_on_request) throw new HttpError(403, "Hanya pemilik yang boleh mengubah harga sewa", "FORBIDDEN");
    return { rental: override, driver: quote.driver_amount ?? 0 };
  }
  if (quote.price_on_request) {
    if (existing) return { rental: existing.rental_amount, driver: existing.driver_amount };
    throw new HttpError(400, "Harga unit ini belum ditetapkan. Isi rental_amount (total harga sewa).", "PRICE_REQUIRED");
  }
  return { rental: quote.rental_amount, driver: quote.driver_amount };
}

r.post("/bookings", ...staff, wrap(async (req, res) => {
  const b = bookingBody.parse(req.body);
  if (b.driver_payout != null && req.user.role !== "owner") throw new HttpError(403, "Hanya pemilik yang boleh mengisi upah sopir", "FORBIDDEN");

  const id = await tx(async (c) => {
    const unit = await pickUnit(c, b);
    if (unit.unit_status !== "active") throw new HttpError(409, "Unit sedang tidak aktif (servis/pensiun)");
    await assertDriver(c, b.driver_id);
    const quote = calcQuote({ model: unit, service: b.service, area: b.area, start_date: b.start_date, end_date: b.end_date, driver_shifts: b.driver_shifts, fees: await loadFees(c) });
    const { rental, driver } = resolveAmounts({ quote, override: b.rental_amount, user: req.user });
    const { rows: [row] } = await c.query(
      `INSERT INTO bookings (kind, unit_id, driver_id, service, area, start_date, end_date, status, customer_name, customer_phone, customer_nik,
                             collateral, rental_amount, driver_amount, discount, paid_amount, driver_payout, notes, driver_shifts, created_by)
       VALUES ('rental',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
      [unit.unit_id, b.driver_id ?? null, b.service, b.service === "with_driver" ? b.area ?? null : null, b.start_date, b.end_date, b.status,
       b.customer_name, b.customer_phone, b.customer_nik ?? null, b.collateral ?? null, rental, driver, b.discount, b.paid_amount,
       b.driver_payout ?? 0, b.notes ?? null, quote.driver_shifts, req.user.id]);
    await audit(req, "create_booking", "bookings", row.id, { unit_id: unit.unit_id, start: b.start_date, end: b.end_date }, c);
    return row.id;
  });
  const { rows: [row] } = await pool.query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
  res.status(201).json({ data: shape(row, req.user) });
}));

r.patch("/bookings/:id", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const d = z.object({
    unit_id: S.id, driver_id: S.id.nullable(), service: S.service, area: S.area.nullable(),
    start_date: S.dateStr, end_date: S.dateStr, status: S.bookingStatus, driver_shifts: z.number().int().min(1).max(60).nullable(),
    customer_name: z.string().trim().min(2).max(100), customer_phone: S.phone, customer_nik: S.nik.nullable(),
    collateral: z.enum(["motor", "deposit"]).nullable(), discount: S.rupiahInt, paid_amount: S.rupiahInt,
    rental_amount: S.rupiahInt, driver_payout: S.rupiahInt, notes: z.string().max(500).nullable()
  }).partial().parse(req.body);
  if (d.driver_payout !== undefined && req.user.role !== "owner") throw new HttpError(403, "Hanya pemilik yang boleh mengisi upah sopir", "FORBIDDEN");

  await tx(async (c) => {
    const { rows: [cur] } = await c.query("SELECT * FROM bookings WHERE id = $1 FOR UPDATE", [id]);
    if (!cur) throw new HttpError(404, "Booking tidak ditemukan");
    const m = { ...cur, ...d };
    if (m.end_date < m.start_date) throw new HttpError(400, "end_date harus >= start_date");

    if (cur.kind === "rental") {
      const { rows: [unit] } = await c.query("SELECT m.* FROM car_units u JOIN car_models m ON m.id = u.model_id WHERE u.id = $1", [m.unit_id]);
      if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
      await assertDriver(c, d.driver_id);
      const repriced = ["unit_id", "start_date", "end_date", "service", "area", "driver_shifts"].some((k) => d[k] !== undefined && d[k] !== cur[k]);
      if (repriced || d.rental_amount !== undefined) {
        if (d.driver_shifts === undefined && (d.start_date || d.end_date)) m.driver_shifts = null;   // durasi berubah -> hitung ulang default
        const quote = calcQuote({ model: unit, service: m.service, area: m.area, start_date: m.start_date, end_date: m.end_date, driver_shifts: m.driver_shifts, fees: await loadFees(c) });
        const a = resolveAmounts({ quote, override: d.rental_amount, user: req.user, existing: cur });
        m.rental_amount = a.rental; m.driver_amount = a.driver; m.driver_shifts = quote.driver_shifts;
      }
      if (m.service === "self_drive") { m.driver_id = null; m.area = null; }
    }
    await c.query(
      `UPDATE bookings SET unit_id=$1, driver_id=$2, service=$3, area=$4, start_date=$5, end_date=$6, status=$7, customer_name=$8,
         customer_phone=$9, customer_nik=$10, collateral=$11, discount=$12, paid_amount=$13, rental_amount=$14, driver_amount=$15,
         driver_payout=$16, notes=$17, driver_shifts=$18 WHERE id=$19`,
      [m.unit_id, m.driver_id, m.service, m.area, m.start_date, m.end_date, m.status, m.customer_name, m.customer_phone, m.customer_nik,
       m.collateral, m.discount, m.paid_amount, m.rental_amount, m.driver_amount, m.driver_payout, m.notes, m.driver_shifts, id]);
    await audit(req, "update_booking", "bookings", id, { ...d, customer_nik: d.customer_nik ? "***" : undefined }, c);
  });
  const { rows: [row] } = await pool.query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
  res.json({ data: shape(row, req.user) });
}));

// ───────────────────────── KALENDER ─────────────────────────
r.get("/calendar", ...staff, wrap(async (req, res) => {
  const q = z.object({ start_date: S.dateStr, end_date: S.dateStr }).refine(S.rangeOk, "end_date harus >= start_date").parse(req.query);
  if (dayCount(q.start_date, q.end_date) > 93) throw new HttpError(400, "Rentang maksimal 93 hari");
  const { rows } = await pool.query(
    `SELECT b.id, b.kind, b.status, b.service, b.start_date, b.end_date, b.customer_name, b.notes,
            u.id AS unit_id, u.label AS unit_label, m.name AS model_name, d.id AS driver_id, d.name AS driver_name
     FROM bookings b JOIN car_units u ON u.id = b.unit_id JOIN car_models m ON m.id = u.model_id LEFT JOIN drivers d ON d.id = b.driver_id
     WHERE b.status <> 'cancelled' AND b.period && daterange($1::date, $2::date + 1, '[)') ORDER BY b.start_date, u.label`,
    [q.start_date, q.end_date]);
  res.json({ data: rows });
}));

// Blokir tanggal unit (servis, dipakai sendiri, dll) agar tampil "penuh" di kalender publik.
r.post("/blocks", ...staff, wrap(async (req, res) => {
  const b = z.object({ unit_id: S.id, start_date: S.dateStr, end_date: S.dateStr, notes: z.string().max(300).optional() })
    .refine(S.rangeOk, "end_date harus >= start_date").parse(req.body);
  const { rows: [row] } = await pool.query(
    `INSERT INTO bookings (kind, unit_id, start_date, end_date, status, notes, created_by)
     VALUES ('block', $1, $2, $3, 'confirmed', $4, $5) RETURNING id`, [b.unit_id, b.start_date, b.end_date, b.notes ?? null, req.user.id]);
  await audit(req, "create_block", "bookings", row.id, b);
  res.status(201).json({ data: { id: row.id } });
}));

r.delete("/blocks/:id", ...staff, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const { rowCount } = await pool.query("DELETE FROM bookings WHERE id = $1 AND kind = 'block'", [id]);
  if (!rowCount) throw new HttpError(404, "Blok tidak ditemukan");
  await audit(req, "delete_block", "bookings", id);
  res.json({ ok: true });
}));

// ───────────────────────── KONTEN: testimoni & galeri ─────────────────────────
mountCrud(r, {
  path: "/testimonials", table: "testimonials", guard: staff,
  schema: z.object({ author_name: z.string().trim().min(2).max(80), rating: z.number().int().min(1).max(5), comment: z.string().trim().min(3).max(1000), photo_url: z.string().max(500).nullable().optional(), is_published: z.boolean().optional() })
});
mountCrud(r, {
  path: "/gallery", table: "gallery_photos", guard: staff, orderBy: "sort_order, id DESC",
  schema: z.object({ image_url: z.string().min(1).max(500), caption: z.string().max(200).nullable().optional(), sort_order: z.number().int().optional(), is_published: z.boolean().optional() })
});

export default r;
