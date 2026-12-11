const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { toIso } = require('./helpers');

// Tabel `admin` (ERD Capstone 1): id_admin, username, password, nama_lengkap, created_at.
// Admin = pemilik Bimbel Wanda (hanya satu akun).

// Hash dummy untuk menyamakan waktu respons saat username tidak ada
// (mencegah menebak username yang valid dari lamanya respons login).
// Konstanta (cost 10, sama dengan hash asli) agar startup tidak menjalankan bcrypt sinkron.
const DUMMY_HASH = '$2b$10$RPFbX1GYVKzKC1ICZPMicujWuiLETgjxVlqp1/z9qPWMjO9ZTYMx2';

// Bentuk data yang dikirim ke frontend (tanpa password).
function toJSON(row) {
  return {
    id: row.id_admin,
    username: row.username,
    namaLengkap: row.nama_lengkap,
    createdAt: toIso(row.created_at),
  };
}

async function count() {
  const { rows } = await query('SELECT COUNT(*) AS total FROM admin');
  return Number(rows[0].total);
}

async function create({ username, password, namaLengkap = 'Administrator' }) {
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    'INSERT INTO admin (username, password, nama_lengkap) VALUES ($1, $2, $3) RETURNING *',
    [String(username).toLowerCase().trim(), hash, namaLengkap],
  );
  return toJSON(rows[0]);
}

/** login(): cek username + password. Mengembalikan data admin, atau null jika salah. */
async function verifyLogin(username, password) {
  const { rows } = await query('SELECT * FROM admin WHERE username = $1', [String(username).toLowerCase().trim()]);
  const valid = await bcrypt.compare(String(password), rows[0] ? rows[0].password : DUMMY_HASH);
  return valid && rows[0] ? toJSON(rows[0]) : null;
}

async function findById(id) {
  const { rows } = await query('SELECT * FROM admin WHERE id_admin = $1', [id]);
  return rows[0] ? toJSON(rows[0]) : null;
}

async function changePassword(id, oldPassword, newPassword) {
  const { rows } = await query('SELECT password FROM admin WHERE id_admin = $1', [id]);
  if (!rows[0] || !(await bcrypt.compare(String(oldPassword), rows[0].password))) return false;
  const hash = await bcrypt.hash(newPassword, 10);
  await query('UPDATE admin SET password = $1 WHERE id_admin = $2', [hash, id]);
  return true;
}

module.exports = { count, create, verifyLogin, findById, changePassword };
