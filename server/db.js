import pg from "pg";
import { config } from "./config.js";

// DATE -> string 'YYYY-MM-DD' (hindari bug zona waktu), NUMERIC/BIGINT -> number
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

// Buang ?sslmode=... dari URL supaya pengaturan ssl di bawah yang dipakai (Supabase pooler memakai sertifikat sendiri).
const connectionString = config.databaseUrl.replace(/([?&])sslmode=[^&]*&?/, "$1").replace(/[?&]$/, "");

export const pool = new pg.Pool({
  connectionString,
  max: 10,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined
});
export const query = (text, params) => pool.query(text, params);

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
