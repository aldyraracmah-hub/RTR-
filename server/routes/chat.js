import { Router } from "express";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { config } from "../config.js";
import { pool } from "../db.js";
import { HttpError, getSettings, rupiah, wrap } from "../utils.js";

const r = Router();
const TRANS = { manual: "Manual", automatic: "Matic" };

// Batasi per IP supaya kuota Gemini tidak habis disalahgunakan.
r.use(rateLimit({
  windowMs: 60_000, limit: 15, standardHeaders: true, legacyHeaders: false,
  message: { error: "Terlalu banyak pesan. Coba lagi sebentar lagi." }
}));

const body = z.object({
  // Pesan pengguna dibatasi 1000 karakter; jawaban bot (riwayat) boleh lebih panjang.
  messages: z.array(z.discriminatedUnion("role", [
    z.object({ role: z.literal("user"), text: z.string().trim().min(1).max(1000) }),
    z.object({ role: z.literal("assistant"), text: z.string().trim().min(1).max(6000) })
  ])).min(1).max(20)
});

// Data mobil & syarat diambil dari database, jadi jawaban chatbot selalu ikut harga terbaru dari dashboard.
async function buildSystemInstruction() {
  const [{ rows: cars }, { rows: terms }, settings] = await Promise.all([
    pool.query(`SELECT m.name, m.category, m.seats, m.fuel, m.base_price, m.price_unit, m.driver_required, m.description,
                       (SELECT array_agg(DISTINCT u.transmission::text) FROM car_units u WHERE u.model_id = m.id AND u.status = 'active') AS transmissions
                FROM car_models m WHERE m.is_published ORDER BY m.sort_order, m.id`),
    pool.query("SELECT * FROM service_terms"),
    getSettings()
  ]);
  const fleet = cars.map((c) => {
    const trans = (c.transmissions || []).map((t) => TRANS[t] || t).join(" / ") || "-";
    const price = c.base_price ? `${rupiah(c.base_price)}${c.price_unit === "per_trip" ? "/perjalanan" : "/hari"}` : "Dikonfirmasi dengan admin";
    return `- ${c.name} (${c.category}, ${c.seats} kursi, ${trans}, ${c.fuel})${c.driver_required ? " [wajib sopir]" : ""} — Harga: ${price}. ${c.description || ""}`;
  }).join("\n");
  const selfDrive = terms.find((t) => t.service === "self_drive");
  const phoneText = settings.phone_display || "lihat tombol WhatsApp";

  return `
Kamu adalah Asisten AI resmi untuk RTR — Ramz Tour Rentcar (rental mobil di ${settings.city || "Medan, Sumatera Utara"}).
Jawablah dalam bahasa Indonesia yang ramah, jelas, natural, dan nyambung dengan isi obrolan sebelumnya.

Data Armada RTR:
${fleet}

Ketentuan Layanan RTR:
- Lepas kunci: dokumen (KTP), motor (jika tidak ada motor, pakai deposit${selfDrive?.deposit_amount ? ` ${rupiah(selfDrive.deposit_amount)}` : " yang nominalnya dibicarakan via chat dengan admin"}), serta ketentuan denda.
- Dengan driver: memerlukan No. KTP (NIK).
- Ketersediaan per tanggal bisa dilihat di kalender pada halaman pemesanan tiap mobil. Tanggal yang penuh ditandai merah.

Aturan menjawab:
- Jawab sesuai konteks chat user, jumlah penumpang, durasi, atau kebutuhan perjalanan.
- Jangan mengarang harga pasti untuk mobil yang harganya konfirmasi admin (seperti Hiace) dan jangan menjanjikan stok pasti tanpa konfirmasi admin.
- Jika user ingin mulai memesan atau butuh negosiasi/konfirmasi akhir, arahkan ke halaman armada/pemesanan atau WhatsApp admin RTR (${phoneText}).
`.trim();
}

let ai = null;

r.post("/", wrap(async (req, res) => {
  if (!config.geminiApiKey) throw new HttpError(503, "Chatbot AI belum diaktifkan.", "AI_DISABLED");
  const { messages } = body.parse(req.body);
  if (messages[messages.length - 1].role !== "user") throw new HttpError(400, "Pesan terakhir harus dari pengguna");

  ai ??= new GoogleGenAI({ apiKey: config.geminiApiKey, httpOptions: { apiVersion: "v1beta" } });
  try {
    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: messages.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text }] })),
      config: { systemInstruction: await buildSystemInstruction(), temperature: 0.65 }
    });
    res.json({ data: { reply: response?.text?.trim() || "Maaf, saya belum bisa memberikan jawaban saat ini." } });
  } catch (e) {
    console.error("Gemini error:", e?.status ?? "", e?.message || e);   // detail lengkap hanya di log server
    const st = Number(e?.status ?? e?.code);
    const msg = String(e?.message || "");
    if (st === 401 || st === 403 || /API key|API_KEY|permission/i.test(msg)) throw new HttpError(502, "Kunci API Gemini tidak valid.", "AI_KEY_INVALID");
    if (st === 429 || /quota|RESOURCE_EXHAUSTED/i.test(msg)) throw new HttpError(502, "Kuota Gemini habis.", "AI_QUOTA");
    if (st === 404 || /not found|not supported/i.test(msg)) throw new HttpError(502, "Model Gemini tidak ditemukan.", "AI_MODEL");
    throw new HttpError(502, "AI sedang tidak bisa dihubungi.", "AI_ERROR");
  }
}));

export default r;
