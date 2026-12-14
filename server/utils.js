import { pool } from "./db.js";

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export async function audit(req, action, entity, entityId, details = {}, client = pool) {
  await client.query(
    "INSERT INTO audit_logs (user_id, action, entity, entity_id, details, ip) VALUES ($1,$2,$3,$4,$5,$6)",
    [req.user?.id ?? null, action, entity, entityId == null ? null : String(entityId), details, req.ip]
  );
}

export const maskNik = (n) => (n ? `${n.slice(0, 4)}${"•".repeat(Math.max(n.length - 8, 0))}${n.slice(-4)}` : null);

export const intParam = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, "ID tidak valid");
  return n;
};

export const dayCount = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;

export const rupiah = (n) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

export async function getSettings(client = pool) {
  const { rows } = await client.query("SELECT key, value FROM site_settings");
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export const waLink = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
