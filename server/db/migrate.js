import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool, tx } from "../db.js";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");
await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
const done = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));

for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) continue;
  await tx(async (c) => {
    await c.query(fs.readFileSync(path.join(dir, f), "utf8"));
    await c.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]);
  });
  console.log("✔ migrasi diterapkan:", f);
}
await pool.end();
