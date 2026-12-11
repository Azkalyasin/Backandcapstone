const { query } = require('../config/db');
const { toDateStr, toIso, likePattern, buildInsert, buildUpdate } = require('./helpers');

// Tabel `achievement` (ERD Capstone 1):
// id_achievement, id_admin (FK), judul_achievement, deskripsi, kategori, tanggal_raih, foto, created_at.

const FIELDS = {
  idAdmin: 'id_admin',
  judulAchievement: 'judul_achievement',
  deskripsi: 'deskripsi',
  kategori: 'kategori',
  tanggalRaih: 'tanggal_raih',
  foto: 'foto',
};
const TRANSFORM = { tanggalRaih: (v) => v || null };

function toJSON(row) {
  return {
    id: row.id_achievement,
    idAdmin: row.id_admin,
    judulAchievement: row.judul_achievement,
    deskripsi: row.deskripsi,
    kategori: row.kategori,
    tanggalRaih: toDateStr(row.tanggal_raih),
    foto: row.foto,
    createdAt: toIso(row.created_at),
  };
}

function buildWhere({ search, kategori }) {
  const where = [];
  const values = [];
  if (search) {
    values.push(likePattern(search));
    where.push(`(judul_achievement ILIKE $${values.length} OR deskripsi ILIKE $${values.length})`);
  }
  if (kategori) {
    values.push(kategori);
    where.push(`kategori = $${values.length}`);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', values };
}

/** tampilkan() */
async function findAll(filters, { limit, skip }) {
  const { clause, values } = buildWhere(filters);
  const [list, total] = await Promise.all([
    query(
      `SELECT * FROM achievement ${clause} ORDER BY tanggal_raih DESC NULLS LAST, id_achievement DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, skip],
    ),
    query(`SELECT COUNT(*) AS total FROM achievement ${clause}`, values),
  ]);
  return { items: list.rows.map(toJSON), total: Number(total.rows[0].total) };
}

async function findById(id) {
  const { rows } = await query('SELECT * FROM achievement WHERE id_achievement = $1', [id]);
  return rows[0] ? toJSON(rows[0]) : null;
}

/** tambah() */
async function create(data) {
  const { text, values } = buildInsert('achievement', data, FIELDS, TRANSFORM);
  const { rows } = await query(text, values);
  return toJSON(rows[0]);
}

/** edit() */
async function update(id, data) {
  const { text, values } = buildUpdate('achievement', 'id_achievement', id, data, FIELDS, TRANSFORM);
  const { rows } = await query(text, values);
  return rows[0] ? toJSON(rows[0]) : null;
}

/** hapus() — kembalikan data yang dihapus (untuk membersihkan foto di Storage). */
async function remove(id) {
  const { rows } = await query('DELETE FROM achievement WHERE id_achievement = $1 RETURNING *', [id]);
  return rows[0] ? toJSON(rows[0]) : null;
}

async function count() {
  const { rows } = await query('SELECT COUNT(*) AS total FROM achievement');
  return Number(rows[0].total);
}

module.exports = { findAll, findById, create, update, remove, count };
