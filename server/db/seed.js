import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { pool } from "../db.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
await pool.query(fs.readFileSync(path.join(dir, "seed.sql"), "utf8"));
console.log("✔ data armada, supir, harga & syarat diisi");

// 1 pemilik + 2 admin. Password dari .env, atau dibuat acak (tampil SEKALI di layar ini).
const accounts = [
  { username: process.env.OWNER_USERNAME || "owner", full_name: "Pemilik RTR", role: "owner", pw: process.env.OWNER_PASSWORD },
  { username: process.env.ADMIN1_USERNAME || "admin1", full_name: "Admin 1", role: "admin", pw: process.env.ADMIN1_PASSWORD },
  { username: process.env.ADMIN2_USERNAME || "admin2", full_name: "Admin 2", role: "admin", pw: process.env.ADMIN2_PASSWORD }
];
const gen = () => crypto.randomBytes(9).toString("base64url") + "7";

for (const a of accounts) {
  const { rowCount } = await pool.query("SELECT 1 FROM users WHERE username = $1", [a.username]);
  if (rowCount) { console.log(`• ${a.username}: sudah ada, dilewati`); continue; }
  const pw = a.pw || gen();
  await pool.query("INSERT INTO users (username, full_name, password_hash, role) VALUES ($1,$2,$3,$4)", [a.username, a.full_name, await bcrypt.hash(pw, 12), a.role]);
  console.log(`✔ akun ${a.role.padEnd(5)} | username: ${a.username} | password: ${a.pw ? "(dari .env)" : pw}  (wajib diganti saat login pertama)`);
}
await pool.end();
