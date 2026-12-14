export async function api(path, { method = "GET", body } = {}) {
  const r = await fetch("/api" + path, {
    method, credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(d.issues?.map((i) => i.message).join("; ") || d.error || "Terjadi kesalahan");
    e.status = r.status; e.code = d.code;
    throw e;
  }
  return d;
}
export const rp = (n) => (n == null ? "—" : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n));
export const iso = (d) => d.toISOString().slice(0, 10);

// Upload foto ke Supabase Storage lewat backend. Mengembalikan URL publik.
export async function uploadImage(file, folder = "cars") {
  if (!file.type.startsWith("image/")) throw new Error("File harus berupa gambar (JPG, PNG, atau WebP)");
  if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran foto maksimal 5 MB");
  const fd = new FormData();
  fd.append("folder", folder);
  fd.append("file", file);
  const r = await fetch("/api/admin/uploads", { method: "POST", credentials: "include", body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(d.error || "Upload gagal");
    e.status = r.status; e.code = d.code;
    throw e;
  }
  return d.data.url;
}
