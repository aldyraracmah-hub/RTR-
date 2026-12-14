import { Router } from "express";
import { z } from "zod";
import { pool } from "../db.js";
import { HttpError, getSettings, rupiah, waLink, wrap } from "../utils.js";
import { area, dateStr, phone, rangeOk, service, transmission } from "../schemas.js";
import { calcQuote, loadFees } from "../services/pricing.js";

const r = Router();

const SERVICE_LABEL = { self_drive: "Lepas kunci (24 jam)", with_driver: "Dengan sopir (12 jam)" };
const AREA_LABEL = { in_city: "dalam kota", out_city: "luar kota" };

async function getTerms() {
  const { rows } = await pool.query("SELECT * FROM service_terms ORDER BY service");
  return Object.fromEntries(rows.map((t) => [t.service, t]));
}

// ── Katalog + filter (jenis, harga, kursi, transmisi) + ketersediaan per tanggal ──
const listQ = z.object({
  category: z.string().max(50).optional(),
  transmission: transmission.optional(),
  min_price: z.coerce.number().int().min(0).optional(),
  max_price: z.coerce.number().int().min(0).optional(),
  min_seats: z.coerce.number().int().min(1).optional(),
  start_date: dateStr.optional(),
  end_date: dateStr.optional(),
  only_available: z.enum(["true", "false"]).optional()
}).refine((v) => !v.start_date || (v.end_date && rangeOk(v)), { message: "Isi start_date & end_date (end >= start)" });

r.get("/cars", wrap(async (req, res) => {
  const q = listQ.parse(req.query);
  const p = [];
  const add = (v) => (p.push(v), `$${p.length}`);
  const where = ["m.is_published"];
  if (q.category) where.push(`m.category = ${add(q.category)}`);
  if (q.min_price != null) where.push(`m.base_price >= ${add(q.min_price)}`);
  if (q.max_price != null) where.push(`m.base_price <= ${add(q.max_price)}`);
  if (q.min_seats) where.push(`m.seats >= ${add(q.min_seats)}`);
  if (q.transmission) where.push(`EXISTS (SELECT 1 FROM car_units t WHERE t.model_id = m.id AND t.status = 'active' AND t.transmission = ${add(q.transmission)})`);

  let availExpr = "NULL::int";
  if (q.start_date) {
    const s = add(q.start_date), e = add(q.end_date);
    availExpr = `(SELECT count(*)::int FROM car_units a WHERE a.model_id = m.id AND a.status = 'active'
       AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.unit_id = a.id AND b.status <> 'cancelled'
                       AND b.period && daterange(${s}::date, ${e}::date + 1, '[)')))`;
  }
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT m.id, m.slug, m.name, m.category, m.seats, m.fuel, m.base_price, m.price_unit, m.driver_required,
              m.driver_included, m.image_url, m.tag, m.description, m.features, m.sort_order,
              (SELECT count(*)::int FROM car_units u WHERE u.model_id = m.id AND u.status = 'active') AS total_units,
              (SELECT array_agg(DISTINCT u.transmission::text) FROM car_units u WHERE u.model_id = m.id AND u.status = 'active') AS transmissions,
              ${availExpr} AS available_units
       FROM car_models m WHERE ${where.join(" AND ")}
     ) x
     WHERE total_units > 0 ${q.only_available === "true" && q.start_date ? "AND available_units > 0" : ""}
     ORDER BY sort_order, id`, p);
  res.json({ data: rows });
}));

r.get("/cars/:slug", wrap(async (req, res) => {
  const { rows: [m] } = await pool.query("SELECT * FROM car_models WHERE slug = $1 AND is_published", [req.params.slug]);
  if (!m) throw new HttpError(404, "Mobil tidak ditemukan");
  const [{ rows: stock }, terms, fees, settings] = await Promise.all([
    pool.query(`SELECT transmission, count(*)::int AS units FROM car_units WHERE model_id = $1 AND status = 'active' GROUP BY transmission`, [m.id]),
    getTerms(), loadFees(pool), getSettings()
  ]);
  res.json({
    data: {
      ...m, stock, terms, driver_fees: fees,
      whatsapp_url: waLink(settings.whatsapp_number, `Halo RTR, saya ingin menyewa ${m.name}. Apakah tersedia?`)
    }
  });
}));

// ── Kalender ketersediaan per tanggal (tanpa membocorkan data penyewa) ──
//  full      (merah)  : semua unit mobil ini terpakai -> tidak bisa dipesan
//  partial   (kuning) : satu jenis transmisi sudah habis, tetapi transmisi lain masih ada
//  available          : semua transmisi masih ada
// by_transmission memuat jumlah unit total & kosong per transmisi, agar pilihan Matic/Manual bisa dinonaktifkan.
r.get("/cars/:slug/calendar", wrap(async (req, res) => {
  const { start_date, end_date } = z.object({ start_date: dateStr, end_date: dateStr }).refine(rangeOk, "end_date harus >= start_date").parse(req.query);
  if ((Date.parse(end_date) - Date.parse(start_date)) / 86400000 > 92) throw new HttpError(400, "Rentang maksimal 93 hari");
  const { rows: [m] } = await pool.query("SELECT id FROM car_models WHERE slug = $1 AND is_published", [req.params.slug]);
  if (!m) throw new HttpError(404, "Mobil tidak ditemukan");
  const { rows } = await pool.query(
    `WITH days AS (SELECT g::date AS day FROM generate_series($2::date, $3::date, interval '1 day') g),
          u AS (SELECT id, transmission FROM car_units WHERE model_id = $1 AND status = 'active')
     SELECT d.day, u.transmission, count(*)::int AS total,
            (count(*) FILTER (WHERE NOT EXISTS (
              SELECT 1 FROM bookings b WHERE b.unit_id = u.id AND b.status <> 'cancelled' AND b.period @> d.day)))::int AS available
     FROM days d CROSS JOIN u GROUP BY d.day, u.transmission ORDER BY d.day`, [m.id, start_date, end_date]);

  const byDay = new Map();
  for (const x of rows) {
    if (!byDay.has(x.day)) byDay.set(x.day, []);
    byDay.get(x.day).push({ transmission: x.transmission, total: x.total, available: x.available });
  }
  const out = [];
  for (let t = Date.parse(start_date); t <= Date.parse(end_date); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const by = byDay.get(date) || [];
    const total = by.reduce((n, x) => n + x.total, 0);
    const available = by.reduce((n, x) => n + x.available, 0);
    const soldOutKinds = by.filter((x) => x.available === 0).length;
    out.push({
      date, total_units: total, available_units: available, by_transmission: by,
      status: available === 0 ? "full" : soldOutKinds > 0 ? "partial" : "available"
    });
  }
  res.json({ data: out });
}));

// ── Kalkulator harga + ketersediaan + link WhatsApp terisi otomatis ──
const quoteBody = z.object({
  car_slug: z.string().min(1),
  start_date: dateStr, end_date: dateStr,
  service, area: area.optional(),
  driver_shifts: z.number().int().min(1).max(60).optional(),   // jumlah paket sopir 12 jam (default = jumlah hari)
  transmission: transmission.optional(),
  name: z.string().trim().max(100).optional(),
  phone: phone.optional(),
  notes: z.string().trim().max(300).optional()
}).refine(rangeOk, { message: "end_date harus >= start_date" });

r.post("/quote", wrap(async (req, res) => {
  const b = quoteBody.parse(req.body);
  const { rows: [m] } = await pool.query("SELECT * FROM car_models WHERE slug = $1 AND is_published", [b.car_slug]);
  if (!m) throw new HttpError(404, "Mobil tidak ditemukan");

  const fees = await loadFees(pool);
  const quote = calcQuote({ model: m, service: b.service, area: b.area, start_date: b.start_date, end_date: b.end_date, driver_shifts: b.driver_shifts, fees });

  const { rows: [{ n }] } = await pool.query(
    `SELECT count(*)::int AS n FROM car_units a WHERE a.model_id = $1 AND a.status = 'active'
       AND ($4::transmission_type IS NULL OR a.transmission = $4)
       AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.unit_id = a.id AND b.status <> 'cancelled'
                       AND b.period && daterange($2::date, $3::date + 1, '[)'))`,
    [m.id, b.start_date, b.end_date, b.transmission ?? null]);

  const [terms, settings] = await Promise.all([getTerms(), getSettings()]);
  const lines = [
    "Halo RTR, saya ingin memesan:",
    `• Mobil: ${m.name}${b.transmission ? ` (${b.transmission === "manual" ? "Manual" : "Matic"})` : ""}`,
    `• Paket: ${SERVICE_LABEL[b.service]}${b.service === "with_driver" && b.area ? ` — ${AREA_LABEL[b.area]}` : ""}`,
    `• Tanggal: ${b.start_date} s/d ${b.end_date} (${quote.days} hari)`,
    quote.driver_shifts ? `• Sopir: ${quote.driver_shifts} x 12 jam` : null,
    `• Estimasi biaya: ${quote.total != null ? rupiah(quote.total) : "mohon info harga"}`,
    b.name ? `• Nama: ${b.name}` : null,
    b.phone ? `• No. HP: ${b.phone}` : null,
    b.notes ? `• Catatan: ${b.notes}` : null
  ].filter(Boolean);

  res.json({
    data: {
      car: { slug: m.slug, name: m.name }, service: b.service, area: b.area ?? null, quote,
      available_units: n, is_available: n > 0, terms: terms[b.service],
      whatsapp_url: waLink(settings.whatsapp_number, lines.join("\n"))
    }
  });
}));

// ── Info kontak, testimoni, galeri ──
r.get("/info", wrap(async (_req, res) => {
  const [settings, terms, fees] = await Promise.all([getSettings(), getTerms(), loadFees(pool)]);
  res.json({ data: { contact: settings, terms, driver_fees: fees } });
}));

r.get("/testimonials", wrap(async (_req, res) => {
  const { rows } = await pool.query("SELECT id, author_name, rating, comment, photo_url, created_at FROM testimonials WHERE is_published ORDER BY id DESC LIMIT 50");
  res.json({ data: rows });
}));

r.get("/gallery", wrap(async (_req, res) => {
  const { rows } = await pool.query("SELECT id, image_url, caption FROM gallery_photos WHERE is_published ORDER BY sort_order, id DESC LIMIT 100");
  res.json({ data: rows });
}));

export default r;
