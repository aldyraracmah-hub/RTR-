import { Router } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { pool } from "../db.js";
import { COOKIE, cookieOpts, requireAuth, signSession } from "../middleware.js";
import { HttpError, audit, wrap } from "../utils.js";
import { password } from "../schemas.js";

const r = Router();
const DUMMY_HASH = bcrypt.hashSync("dummy-password-untuk-timing", 12);
const MAX_FAILS = 5;

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan login. Coba lagi nanti." }
});

const publicUser = (u) => ({
  id: u.id, username: u.username, full_name: u.full_name, role: u.role, must_change_password: u.must_change_password
});

r.post("/login", loginLimiter, wrap(async (req, res) => {
  const { username, password: pw } = z.object({ username: z.string().min(1).max(50), password: z.string().min(1).max(100) }).parse(req.body);
  const { rows: [u] } = await pool.query("SELECT * FROM users WHERE username = $1", [username.toLowerCase()]);

  // selalu jalankan bcrypt agar waktu respons tidak membocorkan apakah username ada
  const ok = await bcrypt.compare(pw, u?.password_hash ?? DUMMY_HASH);

  if (u?.locked_until && u.locked_until > new Date()) {
    throw new HttpError(429, "Akun terkunci sementara karena terlalu banyak percobaan. Coba lagi nanti.", "LOCKED");
  }
  if (!u || !u.is_active || !ok) {
    if (u) {
      await pool.query(
        `UPDATE users SET
           locked_until    = CASE WHEN failed_attempts + 1 >= $2 THEN now() + interval '15 minutes' ELSE locked_until END,
           failed_attempts = CASE WHEN failed_attempts + 1 >= $2 THEN 0 ELSE failed_attempts + 1 END
         WHERE id = $1`, [u.id, MAX_FAILS]);
    }
    await audit({ user: u ? { id: u.id } : null, ip: req.ip }, "login_failed", "user", u?.id ?? null, { username });
    throw new HttpError(401, "Username atau password salah", "BAD_CREDENTIALS");
  }

  await pool.query("UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1", [u.id]);
  res.cookie(COOKIE, signSession(u), cookieOpts);
  await audit({ user: u, ip: req.ip }, "login", "user", u.id);
  res.json({ user: publicUser(u) });
}));

r.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE, { ...cookieOpts, maxAge: undefined });
  res.json({ ok: true });
});

r.get("/me", requireAuth({ allowMustChange: true }), (req, res) => res.json({ user: publicUser(req.user) }));

r.post("/change-password", requireAuth({ allowMustChange: true }), wrap(async (req, res) => {
  const { current_password, new_password } = z.object({ current_password: z.string().min(1), new_password: password }).parse(req.body);
  const { rows: [u] } = await pool.query("SELECT * FROM users WHERE id = $1", [req.user.id]);
  if (!(await bcrypt.compare(current_password, u.password_hash))) throw new HttpError(400, "Password lama salah");
  if (current_password === new_password) throw new HttpError(400, "Password baru harus berbeda");

  const { rows: [updated] } = await pool.query(
    `UPDATE users SET password_hash = $1, must_change_password = false, token_version = token_version + 1
     WHERE id = $2 RETURNING *`, [await bcrypt.hash(new_password, 12), u.id]);
  res.cookie(COOKIE, signSession(updated), cookieOpts);   // sesi lain otomatis tercabut
  await audit(req, "change_password", "user", u.id);
  res.json({ ok: true });
}));

export default r;
