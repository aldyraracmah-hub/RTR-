# Backend RTR (Express + PostgreSQL / Supabase)

> Memakai Supabase? Ikuti panduan di `README.md` utama (DATABASE_URL = Supabase session pooler, SUPABASE_URL + SERVICE_ROLE_KEY untuk foto).

## Menjalankan
```bash
# 1. Buat database (sekali)
sudo -u postgres psql -c "CREATE USER rtr_user WITH PASSWORD 'ganti_password'" \
                      -c "CREATE DATABASE rtr OWNER rtr_user"

# 2. Konfigurasi
cp .env.example .env        # isi DATABASE_URL dan JWT_SECRET (cara membuatnya ada di file)

# 3. Buat tabel + isi data awal + buat 3 akun (1 owner, 2 admin)
npm install
npm run db:setup            # password akun ditampilkan SEKALI di layar bila .env kosong

# 4. Jalankan
npm run server              # http://localhost:4000
```
Semua akun wajib mengganti password saat login pertama.

## Peran & hak akses
| Fitur | Publik (penyewa, tanpa login) | Admin | Pemilik |
|---|:-:|:-:|:-:|
| Lihat katalog, kalender, kalkulator harga, WhatsApp | ✅ | ✅ | ✅ |
| Tambah / kurangi unit mobil, ubah status servis | | ✅ | ✅ |
| Booking manual, ubah/batalkan booking | | ✅ | ✅ |
| Perbaiki kalender (blokir tanggal) | | ✅ | ✅ |
| Foto/deskripsi mobil, testimoni, galeri | | ✅ | ✅ |
| Ubah harga mobil, biaya sopir, syarat & denda | | ❌ | ✅ |
| Kelola sopir, pengaturan kontak | | ❌ | ✅ |
| Lihat keuntungan, upah sopir, pengeluaran | | ❌ | ✅ |
| Buat / nonaktifkan akun admin, audit log | | ❌ | ✅ |

## Keamanan
- Tidak ada pendaftaran publik. Hanya 1 pemilik (dijamin database) dan admin maksimal `MAX_ADMINS` (default 2), dibuat oleh pemilik.
- Password di-hash bcrypt (cost 12), min. 10 karakter huruf+angka. Akun terkunci 15 menit setelah 5x salah; login dibatasi per IP.
- Sesi = cookie `httpOnly` + `SameSite=Strict` (+ `Secure` di production), berlaku 8 jam. Nonaktifkan admin / ganti password otomatis mencabut sesinya.
- NIK KTP disamarkan di daftar; membuka detail tercatat di audit log. Admin tidak melihat upah sopir.
- Jadwal bentrok (mobil maupun sopir) ditolak oleh **constraint database**, bukan hanya aplikasi, jadi aman walau 2 admin input bersamaan.

## Endpoint
**Publik** (`/api`)
- `GET /cars?category=&transmission=&min_price=&max_price=&min_seats=&start_date=&end_date=&only_available=true`
- `GET /cars/:slug` (detail + syarat tiap paket + link WhatsApp) · `GET /cars/:slug/calendar?start_date=&end_date=` (available / partial / full)
- `POST /quote` `{car_slug,start_date,end_date,service,area?,driver_shifts?,transmission?,name?,phone?}` → harga, ketersediaan, `whatsapp_url` terisi otomatis
- `GET /info` · `GET /testimonials` · `GET /gallery`

**Auth** (`/api/auth`): `POST /login` · `POST /logout` · `GET /me` · `POST /change-password`

**Admin + Pemilik** (`/api/admin`)
- `GET|POST /car-models` · `PATCH /car-models/:id` · `POST /car-models/:id/units` · `PATCH|DELETE /units/:id`
- `GET /bookings` · `GET /bookings/:id` · `POST /bookings` · `PATCH /bookings/:id`
- `GET /calendar?start_date=&end_date=` · `POST /blocks` · `DELETE /blocks/:id`
- `GET /drivers?start_date=&end_date=` (tandai sopir yang sedang terpakai)
- `POST /uploads` (multipart: `file` + `folder` = cars|drivers|gallery|testimonials; JPG/PNG/WebP, maks `UPLOAD_MAX_MB`) → `{data:{url}}` — disimpan di Supabase Storage
- `POST /car-models` menerima `initial_units: {transmission, quantity}` agar mobil baru langsung tampil
- CRUD `/testimonials`, `/gallery`

**Pemilik saja** (`/api/owner`)
- `GET|POST /users` · `PATCH /users/:id` (nonaktifkan / reset password) · `GET /audit-logs`
- `GET /reports/summary?from=&to=` · CRUD `/expenses` · CRUD `/drivers`
- `PUT /driver-fees/:area` (`fee_per_12h`) · `PUT /terms/:service` · `PATCH /settings`

## Aturan harga
- **Lepas kunci**: harga mobil × hari (24 jam). Wajib: jaminan `motor` atau `deposit`.
- **Dengan sopir**: harga mobil × hari + biaya sopir **per 12 jam**. Rute dalam kota Rp150.000, luar kota Rp200.000 per paket 12 jam. Jumlah paket default = jumlah hari; isi `driver_shifts` bila sopir dipakai lebih lama (mis. 24 jam = 2 paket per hari). Wajib NIK.
- **Hiace**: wajib sopir, harga per trip 12 jam sudah termasuk BBM & sopir. Harga belum diisi → "hubungi kami" sampai pemilik mengisinya.
- Keuntungan = pendapatan (booking confirmed/ongoing/completed) − upah sopir − pengeluaran.
