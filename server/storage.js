// Supabase Storage: foto mobil, sopir, galeri. Upload hanya lewat backend (service-role key TIDAK pernah dikirim ke browser).
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";
import { HttpError } from "./utils.js";

export const storageEnabled = Boolean(config.supabaseUrl && config.supabaseServiceKey);

let client;
const sb = () => {
  if (!storageEnabled) {
    throw new HttpError(503, "Upload foto belum aktif: isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env", "STORAGE_DISABLED");
  }
  client ??= createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
};

export const FOLDERS = ["cars", "drivers", "gallery", "testimonials"];

// Jangan percaya Content-Type dari browser: cek tanda byte file sebenarnya.
export function sniffImage(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

// Buat bucket publik bila belum ada (dipanggil saat server start).
export async function ensureBucket() {
  if (!storageEnabled) {
    console.log("• Supabase Storage tidak dikonfigurasi — upload foto nonaktif.");
    return;
  }
  const s = sb();
  const { data } = await s.storage.getBucket(config.supabaseBucket);
  if (data) return;
  const { error } = await s.storage.createBucket(config.supabaseBucket, {
    public: true,
    fileSizeLimit: config.uploadMaxMb * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"]
  });
  if (error) throw error;
  console.log(`✔ bucket Supabase "${config.supabaseBucket}" dibuat`);
}

export async function uploadImage(buffer, folder, { name } = {}) {
  const s = sb();   // gagal lebih awal (503) bila Supabase belum dikonfigurasi
  const type = sniffImage(buffer);
  if (!type) throw new HttpError(400, "File harus berupa gambar JPG, PNG, atau WebP", "BAD_IMAGE");
  const path = `${folder}/${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${type.ext}`;
  const { error } = await s.storage.from(config.supabaseBucket).upload(path, buffer, {
    contentType: type.mime, cacheControl: "31536000", upsert: false
  });
  if (error) {
    console.error("Supabase upload gagal:", error);
    throw new HttpError(502, "Gagal menyimpan foto ke Supabase Storage", "STORAGE_ERROR");
  }
  const { data } = s.storage.from(config.supabaseBucket).getPublicUrl(path);
  return { url: data.publicUrl, path, name };
}
