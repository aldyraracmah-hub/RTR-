// Memindahkan foto bawaan (public/images/*.png) ke Supabase Storage lalu mengarahkan car_models.image_url ke sana.
// Jalankan sekali setelah db:setup:  npm run storage:seed-images
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../db.js";
import { ensureBucket, uploadImage } from "../storage.js";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "images");
await ensureBucket();
for (const f of fs.readdirSync(dir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !f.startsWith("rtr-logo"))) {
  const local = `/images/${f}`;
  const { rowCount } = await pool.query("SELECT 1 FROM car_models WHERE image_url = $1", [local]);
  if (!rowCount) { console.log(`• ${f}: tidak dipakai mobil mana pun / sudah dipindah, dilewati`); continue; }
  const { url } = await uploadImage(fs.readFileSync(path.join(dir, f)), "cars");
  await pool.query("UPDATE car_models SET image_url = $1 WHERE image_url = $2", [url, local]);
  console.log(`✔ ${f} -> ${url}`);
}
await pool.end();
