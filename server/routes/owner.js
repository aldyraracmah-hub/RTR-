// Khusus PEMILIK: kelola akun admin, lihat keuntungan, keuangan, audit log, harga & pengaturan.
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { config } from "../config.js";
import { pool } from "../db.js";
import { ownerOnly } from "../middleware.js";
import { HttpError, audit, intParam, wrap } from "../utils.js";
import * as S from "../schemas.js";
import { mountCrud } from "./crud.js";

const r = Router();

// ───────────── AKUN ADMIN (tidak ada pendaftaran publik; hanya pemilik yang bisa membuat) ─────────────
const USER_COLS = "id, username, full_name, role, is_active, must_change_password, last_login_at, created_at";

r.get("/users", ...ownerOnly, wrap(async (_req, res) => {
  const { rows } = await pool.query(`SELECT ${USER_COLS} FROM users ORDER BY role, id`);
  res.json({ data: rows });
}));

r.post("/users", ...ownerOnly, wrap(async (req, res) => {
  const b = z.object({
    username: z.string().regex(/^[a-z0-9_.]{3,30}$/, "Username 3-30 karakter: huruf kecil, angka, _ atau ."),
    full_name: z.string().trim().min(2).max(100),
    password: S.password
  }).parse(req.body);
  const { rows: [{ n }] } = await pool.query("SELECT count(*)::int AS n FROM users WHERE role = 'admin' AND is_active");
  if (n >= config.maxAdmins) throw new HttpError(409, `Jumlah admin aktif sudah mencapai batas (${config.maxAdmins}). Nonaktifkan admin lain dulu.`, "ADMIN_LIMIT");
  const { rows: [u] } = await pool.query(
    `INSERT INTO users (username, full_name, password_hash, role, created_by) VALUES ($1,$2,$3,'admin',$4) RETURNING ${USER_COLS}`,
    [b.username, b.full_name, await bcrypt.hash(b.password, 12), req.user.id]);
  await audit(req, "create_admin", "users", u.id, { username: u.username });
  res.status(201).json({ data: u });
}));

r.patch("/users/:id", ...ownerOnly, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const b = z.object({ full_name: z.string().trim().min(2).max(100), is_active: z.boolean(), new_password: S.password }).partial().parse(req.body);
  const { rows: [t] } = await pool.query("SELECT id, role, is_active FROM users WHERE id = $1", [id]);
  if (!t) throw new HttpError(404, "User tidak ditemukan");
  if (t.role !== "admin") throw new HttpError(403, "Akun pemilik tidak dapat diubah lewat endpoint ini (gunakan ganti password)");
  if (b.is_active === true && !t.is_active) {
    const { rows: [{ n }] } = await pool.query("SELECT count(*)::int AS n FROM users WHERE role = 'admin' AND is_active");
    if (n >= config.maxAdmins) throw new HttpError(409, `Batas admin aktif (${config.maxAdmins}) tercapai`, "ADMIN_LIMIT");
  }
  const sets = [], p = [];
  const add = (sql, v) => { p.push(v); sets.push(sql.replace("?", `$${p.length}`)); };
  if (b.full_name !== undefined) add("full_name = ?", b.full_name);
  if (b.is_active !== undefined) add("is_active = ?", b.is_active);
  if (b.new_password !== undefined) {
    add("password_hash = ?", await bcrypt.hash(b.new_password, 12));
    sets.push("must_change_password = true", "failed_attempts = 0", "locked_until = NULL");
  }
  if (b.is_active === false || b.new_password !== undefined) sets.push("token_version = token_version + 1");  // paksa logout
  if (!sets.length) throw new HttpError(400, "Tidak ada data yang diubah");
  p.push(id);
  const { rows: [u] } = await pool.query(`UPDATE users SET ${sets.join(", ")} WHERE id = $${p.length} RETURNING ${USER_COLS}`, p);
  await audit(req, "update_admin", "users", id, { ...b, new_password: b.new_password ? "***" : undefined });
  res.json({ data: u });
}));

r.get("/audit-logs", ...ownerOnly, wrap(async (req, res) => {
  const limit = z.coerce.number().int().min(1).max(200).default(50).parse(req.query.limit);
  const { rows } = await pool.query(
    `SELECT a.id, a.action, a.entity, a.entity_id, a.details, a.ip, a.created_at, u.username
     FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT $1`, [limit]);
  res.json({ data: rows });
}));

// ───────────── LAPORAN KEUNTUNGAN ─────────────
// Pendapatan = total booking berstatus confirmed/ongoing/completed (dihitung pada bulan tanggal mulai sewa).
// Keuntungan = pendapatan - upah sopir - pengeluaran.
const REV = "b.kind = 'rental' AND b.status IN ('confirmed','ongoing','completed')";

r.get("/reports/summary", ...ownerOnly, wrap(async (req, res) => {
  const q = z.object({ from: S.dateStr, to: S.dateStr }).refine((v) => v.to >= v.from, "to harus >= from").parse(req.query);
  const [sum, exp, byModel, monthly, expByCat] = await Promise.all([
    pool.query(`SELECT count(*)::int AS bookings, COALESCE(sum(total_price),0) AS revenue, COALESCE(sum(paid_amount),0) AS received,
                       COALESCE(sum(driver_payout),0) AS driver_payout
                FROM bookings b WHERE ${REV} AND start_date BETWEEN $1 AND $2`, [q.from, q.to]),
    pool.query("SELECT COALESCE(sum(amount),0) AS total FROM expenses WHERE expense_date BETWEEN $1 AND $2", [q.from, q.to]),
    pool.query(`SELECT m.name, count(*)::int AS bookings, COALESCE(sum(b.total_price),0) AS revenue
                FROM bookings b JOIN car_units u ON u.id = b.unit_id JOIN car_models m ON m.id = u.model_id
                WHERE ${REV} AND b.start_date BETWEEN $1 AND $2 GROUP BY m.name ORDER BY revenue DESC`, [q.from, q.to]),
    pool.query(`SELECT to_char(start_date, 'YYYY-MM') AS month, COALESCE(sum(total_price),0) AS revenue,
                       COALESCE(sum(driver_payout),0) AS driver_payout
                FROM bookings b WHERE ${REV} AND start_date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 1`, [q.from, q.to]),
    pool.query("SELECT category, sum(amount) AS total FROM expenses WHERE expense_date BETWEEN $1 AND $2 GROUP BY category ORDER BY total DESC", [q.from, q.to])
  ]);
  const s = sum.rows[0];
  res.json({
    data: {
      period: q, bookings: s.bookings, revenue: s.revenue, received: s.received, outstanding: s.revenue - s.received,
      driver_payout: s.driver_payout, expenses: exp.rows[0].total,
      profit: s.revenue - s.driver_payout - exp.rows[0].total,
      by_model: byModel.rows, monthly: monthly.rows, expenses_by_category: expByCat.rows
    }
  });
}));

// ───────────── PENGELUARAN, SOPIR, PENGATURAN ─────────────
mountCrud(r, {
  path: "/expenses", table: "expenses", guard: ownerOnly, orderBy: "expense_date DESC, id DESC", withUser: true,
  schema: z.object({
    unit_id: S.id.nullable().optional(),
    category: z.enum(["bbm", "servis", "cuci", "pajak_asuransi", "denda", "lainnya"]),
    amount: z.number().int().positive(), expense_date: S.dateStr.optional(), description: z.string().max(300).nullable().optional()
  })
});
mountCrud(r, {
  path: "/drivers", table: "drivers", guard: ownerOnly, orderBy: "name",
  schema: z.object({ name: z.string().trim().min(2).max(60), phone: S.phone.nullable().optional(), photo_url: z.string().max(500).nullable().optional(), is_active: z.boolean().optional(), notes: z.string().max(300).nullable().optional() })
});

r.put("/driver-fees/:area", ...ownerOnly, wrap(async (req, res) => {
  const area = S.area.parse(req.params.area);
  const { fee_per_12h } = z.object({ fee_per_12h: S.rupiahInt }).parse(req.body);
  await pool.query("UPDATE driver_fees SET fee_per_12h = $1 WHERE area = $2", [fee_per_12h, area]);
  await audit(req, "update_driver_fee", "driver_fees", area, { fee_per_12h });
  res.json({ ok: true });
}));

r.put("/terms/:service", ...ownerOnly, wrap(async (req, res) => {
  const service = S.service.parse(req.params.service);
  const d = z.object({
    title: z.string().max(80), duration_hours: z.number().int().min(1).max(168), requirements: z.array(z.string().max(200)).max(15),
    deposit_amount: S.rupiahInt.nullable(), late_fee_per_hour: S.rupiahInt.nullable(), penalty_notes: z.string().max(1000).nullable()
  }).partial().parse(req.body);
  const keys = Object.keys(d);
  if (!keys.length) throw new HttpError(400, "Tidak ada data yang diubah");
  await pool.query(`UPDATE service_terms SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(",")} WHERE service = $${keys.length + 1}`, [...keys.map((k) => d[k]), service]);
  await audit(req, "update_terms", "service_terms", service, d);
  res.json({ ok: true });
}));

r.patch("/settings", ...ownerOnly, wrap(async (req, res) => {
  const d = z.object({
    whatsapp_number: z.string().regex(/^\d{8,15}$/, "Format internasional tanpa + / 0, mis. 6282162503778"),
    phone_display: z.string().max(30), instagram: z.string().max(60), tiktok: z.string().max(60),
    address: z.string().max(300), opening_hours: z.string().max(200), maps_url: z.string().url().max(500).or(z.literal("")),
    city: z.string().max(100), brand: z.string().max(100)
  }).partial().parse(req.body);
  for (const [k, v] of Object.entries(d)) {
    await pool.query("INSERT INTO site_settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [k, v]);
  }
  await audit(req, "update_settings", "site_settings", null, d);
  res.json({ ok: true });
}));

export default r;
