# RTR — Ramz Tour Rentcar

Website rental mobil: React + Vite (frontend), Express (API), **Supabase** (PostgreSQL + Storage).

## Alur data (tanpa ubah kode)
| Yang diubah pemilik di dashboard `/admin` | Langsung berlaku di website pelanggan |
|---|---|
| Harga mobil, biaya sopir, deskripsi, label | Kartu mobil, kalkulator & estimasi booking |
| Tambah mobil baru + foto + jumlah unit | Muncul di halaman Pilihan Mobil |
| Ganti foto mobil / sembunyikan mobil | Foto & daftar mobil |
| Tambah sopir + foto | Dipakai di booking manual |
| Nomor WhatsApp, alamat, Instagram, jam buka | Semua tombol WhatsApp, footer, dan chatbot |

Frontend **tidak lagi** membaca `src/data/cars.js` (isinya kini hanya fungsi bantu). Data diambil dari
`GET /api/cars`, `GET /api/cars/:slug`, `POST /api/quote`, dan `GET /api/info`.

## Setup Supabase
1. Buat project di <https://supabase.com>.
2. **Database**: klik **Connect** → *Session pooler* → salin URI ke `DATABASE_URL` (ganti `[YOUR-PASSWORD]`, URL-encode bila ada karakter khusus).
3. **Storage**: *Project Settings → API* → salin **Project URL** ke `SUPABASE_URL` dan **service_role key** ke `SUPABASE_SERVICE_ROLE_KEY`. Bucket `rtr-media` (publik) dibuat otomatis oleh server.
4. Jalankan:
```bash
cp .env.example .env            # isi DATABASE_URL, SUPABASE_*, JWT_SECRET
npm install
npm run db:setup                # buat tabel + data awal + 3 akun (password tampil SEKALI di layar)
npm run storage:seed-images     # (sekali) pindahkan foto bawaan ke Supabase Storage
```
Keamanan: migrasi `004_supabase_rls.sql` mengaktifkan Row Level Security di semua tabel tanpa policy, jadi
*anon key* Supabase tidak bisa membaca/menulis data. Semua akses lewat backend.

## Chatbot AI (Gemini)
Isi `GEMINI_API_KEY` di file `.env` (di server, **tanpa** awalan `VITE_`). Key dibuat di <https://aistudio.google.com/apikey>.
Browser hanya memanggil `POST /api/chat`; server yang menghubungi Gemini, jadi key tidak terlihat pelanggan. Setelah mengisi key, restart `npm run server`.
Model bisa diganti lewat `GEMINI_MODEL`. Data mobil & harga untuk chatbot diambil otomatis dari database.

## Kalender ketersediaan
Di halaman booking tiap jenis mobil ada kalender pilih tanggal + grid per transmisi (mirip kalender admin, tanpa data penyewa).
- **Merah** = semua unit jenis mobil itu terpakai → tanggal tidak bisa dipilih.
- **Kuning** = salah satu transmisi habis (mis. Matic cuma 1 unit dan sedang dipakai) tapi yang lain masih ada → tanggal bisa dipilih, tombol transmisi yang habis otomatis nonaktif.
- Bila pelanggan sudah memilih transmisi, tanggal di mana transmisi itu habis ikut tampil merah.
Data dari `GET /api/cars/:slug/calendar` (`by_transmission` = total & sisa unit per transmisi).

## Menjalankan
**Pengembangan** (2 terminal):
```bash
npm run server     # API  http://localhost:4000
npm run dev        # Web  http://localhost:5173  (/api diteruskan ke :4000)
```
**Produksi** (1 server, 1 domain — cookie login aman):
```bash
npm run build
NODE_ENV=production TRUST_PROXY=true npm run server   # Express menyajikan API + hasil build
```
Login staf: `/admin` (pemilik: semua fitur; admin: booking, kalender, mobil & unit, foto — tanpa harga & keuangan).

## Dashboard
- **Booking**: admin & pemilik bisa input booking manual (pilih mobil/unit, paket, sopir, jaminan, diskon, pembayaran). Jadwal bentrok mobil/sopir ditolak database.
- **Mobil**: tambah mobil baru + foto + unit awal; ganti foto; sembunyikan/tampilkan; edit info; tambah/kurangi unit. Harga & biaya sopir: pemilik saja.
- **Sopir** (pemilik): tambah sopir + foto, ubah HP, nonaktifkan.
- **Pengaturan** (pemilik): WhatsApp, alamat, Instagram, jam buka, dst.

Detail hak akses & endpoint: `server/README.md`.
