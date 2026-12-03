# RTR — Ramz Tour Rentcar

Starter website rental mobil menggunakan React, React Router, Vite, CSS, dan Express.

## Menjalankan project

Pastikan Node.js versi 18 atau lebih baru sudah terpasang.

```bash
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite (umumnya http://localhost:5173).

## Menjalankan Express API (opsional)

Buka terminal kedua:

```bash
npm run server
```

API tersedia di:
- `http://localhost:4000/api/health`
- `http://localhost:4000/api/config`

Frontend saat ini menggunakan alur pemesanan langsung ke WhatsApp. Express disediakan sebagai fondasi jika nanti ingin menambahkan database, autentikasi admin, atau manajemen booking.

## Konfigurasi nomor WhatsApp

Nomor admin saat ini disetel pada `src/App.jsx` sebagai `WA_NUMBER`:

```js
const WA_NUMBER = "6282162503778";
```

Gunakan format internasional tanpa tanda `+`, spasi, atau angka 0 di depan. Ganti dengan nomor admin yang benar sebelum website dipublikasikan.

Nomor yang sama juga menjadi default API di `server/index.js`.

## Data armada dan harga

Data katalog berada di `src/data/cars.js`. Harga awal mengikuti daftar harga RTR yang diberikan:
- Avanza Veloz Facelift — Rp350.000/hari
- Avanza All New — Rp375.000/hari
- Calya Facelift — Rp300.000/hari
- Innova Reborn — Rp550.000/hari
- Hiace Premio/Commuter — harga per perjalanan, konfirmasi admin

Harga, transmisi, dan foto dapat disesuaikan di file tersebut. Foto kendaraan dan logo sudah menggunakan aset yang dipotong dari gambar referensi RTR yang diberikan. Karena sumbernya berupa flyer, kualitas foto mobil mengikuti resolusi flyer; foto asli beresolusi tinggi akan membuat hasil katalog lebih tajam.

## Build untuk deployment

```bash
npm run build
```

Hasil build frontend berada di folder `dist`.

## Catatan fitur

- React Router: `/`, `/armada`, `/booking/:id`
- Filter kategori mobil
- Pilihan tanggal mulai dan selesai
- Kalkulasi durasi dan estimasi biaya berdasarkan harga harian
- Pilihan lepas kunci / dengan driver
- Ringkasan booking dan pesan WhatsApp otomatis
- Express API sederhana sebagai fondasi backend

Ketersediaan mobil dan konfirmasi harga belum terhubung ke database/admin. Admin tetap perlu mengonfirmasi ketersediaan serta harga final melalui WhatsApp.
