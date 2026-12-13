import jwt from "jsonwebtoken";
import { ZodError } from "zod";
import { config } from "./config.js";
import { pool } from "./db.js";
import { HttpError, wrap } from "./utils.js";

export const COOKIE = "rtr_session";
export const cookieOpts = {
  httpOnly: true,
  sameSite: "strict",
  secure: config.isProd,
  path: "/",
  maxAge: config.sessionHours * 3600 * 1000
};

export const signSession = (u) =>
  jwt.sign({ sub: String(u.id), tv: u.token_version }, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: `${config.sessionHours}h`
  });

// Login wajib + cek ke DB setiap request: akun dinonaktifkan / sesi dicabut langsung berlaku.
export const requireAuth = ({ allowMustChange = false } = {}) =>
  wrap(async (req, _res, next) => {
    const token = req.cookies?.[COOKIE];
    if (!token) throw new HttpError(401, "Silakan login", "UNAUTHENTICATED");
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    } catch {
      throw new HttpError(401, "Sesi tidak valid atau kedaluwarsa", "UNAUTHENTICATED");
    }
    const { rows } = await pool.query(
      "SELECT id, username, full_name, role, is_active, token_version, must_change_password FROM users WHERE id = $1",
      [payload.sub]
    );
    const u = rows[0];
    if (!u || !u.is_active || u.token_version !== payload.tv) {
      throw new HttpError(401, "Sesi tidak valid atau kedaluwarsa", "UNAUTHENTICATED");
    }
    if (u.must_change_password && !allowMustChange) {
      throw new HttpError(403, "Anda harus mengganti password terlebih dahulu", "PASSWORD_CHANGE_REQUIRED");
    }
    req.user = u;
    next();
  });

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, "Akses ditolak untuk peran Anda", "FORBIDDEN"));

export const staff = [requireAuth(), requireRole("owner", "admin")];
export const ownerOnly = [requireAuth(), requireRole("owner")];

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Data tidak valid",
      issues: err.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, code: err.code });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "JSON tidak valid" });
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: `Ukuran foto maksimal ${config.uploadMaxMb} MB`, code: "FILE_TOO_LARGE" });
  if (typeof err.code === "string" && err.code.startsWith("LIMIT_")) return res.status(400).json({ error: "Upload tidak valid" });

  switch (err.code) {
    case "23P01":
      return res.status(409).json({
        error: err.constraint === "bookings_driver_no_overlap"
          ? "Sopir tersebut sudah bertugas di tanggal yang beririsan"
          : "Mobil tersebut sudah dipakai / diblok di tanggal yang beririsan",
        code: "SCHEDULE_CONFLICT"
      });
    case "23505": return res.status(409).json({ error: "Data duplikat", code: "DUPLICATE" });
    case "23503": return res.status(409).json({ error: "Data masih dipakai data lain. Nonaktifkan saja, jangan dihapus.", code: "IN_USE" });
    case "23514": return res.status(400).json({ error: err.message.includes("wajib memakai sopir") ? err.message : "Data melanggar aturan bisnis", code: "RULE_VIOLATION" });
  }
  console.error(err);
  res.status(500).json({ error: "Terjadi kesalahan pada server" });
}
