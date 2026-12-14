import { pool } from "../db.js";
import { HttpError, audit, intParam, wrap } from "../utils.js";

// CRUD generik untuk tabel sederhana. Nama tabel/kolom berasal dari kode (bukan input user) -> aman.
export function mountCrud(router, { path, table, schema, guard, orderBy = "id DESC", withUser = false }) {
  router.get(path, ...guard, wrap(async (_req, res) => {
    const { rows } = await pool.query(`SELECT * FROM ${table} ORDER BY ${orderBy}`);
    res.json({ data: rows });
  }));

  router.post(path, ...guard, wrap(async (req, res) => {
    const d = schema.parse(req.body);
    if (withUser) d.created_by = req.user.id;
    const keys = Object.keys(d);
    const { rows: [row] } = await pool.query(
      `INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
      keys.map((k) => d[k]));
    await audit(req, `create_${table}`, table, row.id);
    res.status(201).json({ data: row });
  }));

  router.patch(`${path}/:id`, ...guard, wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const d = schema.partial().parse(req.body);
    const keys = Object.keys(d).filter((k) => d[k] !== undefined);
    if (!keys.length) throw new HttpError(400, "Tidak ada data yang diubah");
    const { rows: [row] } = await pool.query(
      `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(",")} WHERE id = $${keys.length + 1} RETURNING *`,
      [...keys.map((k) => d[k]), id]);
    if (!row) throw new HttpError(404, "Data tidak ditemukan");
    await audit(req, `update_${table}`, table, id, d);
    res.json({ data: row });
  }));

  router.delete(`${path}/:id`, ...guard, wrap(async (req, res) => {
    const id = intParam(req.params.id);
    const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    if (!rowCount) throw new HttpError(404, "Data tidak ditemukan");
    await audit(req, `delete_${table}`, table, id);
    res.json({ ok: true });
  }));
}
