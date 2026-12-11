const { query } = require('../config/db');
const { toIso, likePattern, buildInsert, buildUpdate } = require('./helpers');

// Tabel `program_belajar` (ERD Capstone 1):
// id_program, id_admin (FK), nama_program, deskripsi, jenjang, biaya, jadwal, created_at.

const FIELDS = {
  idAdmin: 'id_admin',
  namaProgram: 'nama_program',
  deskripsi: 'deskripsi',
  jenjang: 'jenjang',
  biaya: 'biaya',
  jadwal: 'jadwal',
};

function toJSON(row) {
  return {
    id: row.id_program,
    idAdmin: row.id_admin,
    namaProgram: row.nama_program,
    deskripsi: row.deskripsi,
    jenjang: row.jenjang,
    biaya: Number(row.biaya),
    jadwal: row.jadwal,
    createdAt: toIso(row.created_at),
  };
}

function buildWhere({ search, jenjang }) {
  const where = [];
  const values = [];
  if (search) {
    values.push(likePattern(search));
    where.push(`(nama_program ILIKE $${values.length} OR deskripsi ILIKE $${values.length})`);
  }
  if (jenjang) {
    values.push(jenjang);
    where.push(`jenjang = $${values.length}`);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', values };
}

/** tampilkan() */
async function findAll(filters, { limit, skip }) {
  const { clause, values } = buildWhere(filters);
  const [list, total] = await Promise.all([
    query(
      `SELECT * FROM program_belajar ${clause} ORDER BY id_program ASC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, skip],
    ),
    query(`SELECT COUNT(*) AS total FROM program_belajar ${clause}`, values),
  ]);
  return { items: list.rows.map(toJSON), total: Number(total.rows[0].total) };
}

async function findById(id) {
  const { rows } = await query('SELECT * FROM program_belajar WHERE id_program = $1', [id]);
  return rows[0] ? toJSON(rows[0]) : null;
}

/** tambah() */
async function create(data) {
  const { text, values } = buildInsert('program_belajar', data, FIELDS);
  const { rows } = await query(text, values);
  return toJSON(rows[0]);
}

/** edit() */
async function update(id, data) {
  const { text, values } = buildUpdate('program_belajar', 'id_program', id, data, FIELDS);
  const { rows } = await query(text, values);
  return rows[0] ? toJSON(rows[0]) : null;
}

/** hapus() — pendaftar yang memilih program ini tetap ada (id_program -> NULL). */
async function remove(id) {
  const { rows } = await query('DELETE FROM program_belajar WHERE id_program = $1 RETURNING id_program', [id]);
  return rows.length > 0;
}

async function count() {
  const { rows } = await query('SELECT COUNT(*) AS total FROM program_belajar');
  return Number(rows[0].total);
}

module.exports = { findAll, findById, create, update, remove, count };
