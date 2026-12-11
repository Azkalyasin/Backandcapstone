const { query } = require('../config/db');
const { toIso, likePattern, buildInsert } = require('./helpers');

// Tabel `pendaftar` (ERD Capstone 1):
// id_pendaftar, id_program (FK), nama_lengkap, jenis_kelamin, asal_sekolah, kelas,
// jenis_kelas ('Private'/'Reguler'), no_telepon, email, alamat, status, created_at.

const JENIS_KELAS = ['Private', 'Reguler'];
const JENIS_KELAMIN = ['Laki-laki', 'Perempuan'];
const STATUS = ['Baru', 'Aktif', 'Selesai'];

const FIELDS = {
  idProgram: 'id_program',
  namaLengkap: 'nama_lengkap',
  jenisKelamin: 'jenis_kelamin',
  asalSekolah: 'asal_sekolah',
  kelas: 'kelas',
  jenisKelas: 'jenis_kelas',
  noTelepon: 'no_telepon',
  email: 'email',
  alamat: 'alamat',
};

// Nama program ikut diambil (JOIN) agar tabel admin bisa menampilkan kolom "Program".
const SELECT = `SELECT p.*, pb.nama_program, pb.jenjang
  FROM pendaftar p LEFT JOIN program_belajar pb ON pb.id_program = p.id_program`;

function toJSON(row) {
  return {
    id: row.id_pendaftar,
    idProgram: row.id_program,
    namaProgram: row.nama_program || '',
    jenjang: row.jenjang || '',
    namaLengkap: row.nama_lengkap,
    jenisKelamin: row.jenis_kelamin,
    asalSekolah: row.asal_sekolah,
    kelas: row.kelas,
    jenisKelas: row.jenis_kelas,
    noTelepon: row.no_telepon,
    email: row.email,
    alamat: row.alamat,
    status: row.status,
    createdAt: toIso(row.created_at),
  };
}

function buildWhere({ search, jenisKelas, idProgram, status }) {
  const where = [];
  const values = [];
  if (status) {
    values.push(status);
    where.push(`p.status = $${values.length}`);
  }
  if (jenisKelas) {
    values.push(jenisKelas);
    where.push(`p.jenis_kelas = $${values.length}`);
  }
  if (idProgram) {
    values.push(idProgram);
    where.push(`p.id_program = $${values.length}`);
  }
  if (search) {
    values.push(likePattern(search));
    const ph = `$${values.length}`;
    where.push(`(p.nama_lengkap ILIKE ${ph} OR p.asal_sekolah ILIKE ${ph} OR p.no_telepon ILIKE ${ph} OR p.email ILIKE ${ph})`);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', values };
}

async function findAll(filters, { limit, skip }) {
  const { clause, values } = buildWhere(filters);
  const [list, total] = await Promise.all([
    query(
      `${SELECT} ${clause} ORDER BY p.created_at DESC, p.id_pendaftar DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, skip],
    ),
    query(`SELECT COUNT(*) AS total FROM pendaftar p ${clause}`, values),
  ]);
  return { items: list.rows.map(toJSON), total: Number(total.rows[0].total) };
}

async function findById(id) {
  const { rows } = await query(`${SELECT} WHERE p.id_pendaftar = $1`, [id]);
  return rows[0] ? toJSON(rows[0]) : null;
}

/** daftar(): simpan formulir pendaftaran online (status selalu 'Baru'). */
async function create(data) {
  const { text, values } = buildInsert('pendaftar', data, FIELDS);
  const { rows } = await query(text, values);
  return findById(rows[0].id_pendaftar);
}

/** ubahStatus(): admin memperbarui status pendaftar (Baru -> Aktif -> Selesai). */
async function updateStatus(id, status) {
  const { rows } = await query('UPDATE pendaftar SET status = $1 WHERE id_pendaftar = $2 RETURNING id_pendaftar', [status, id]);
  return rows.length ? findById(id) : null;
}

async function remove(id) {
  const { rows } = await query('DELETE FROM pendaftar WHERE id_pendaftar = $1 RETURNING id_pendaftar', [id]);
  return rows.length > 0;
}

/** hitungTotal(): total peserta untuk dashboard admin, plus rincian per jenis kelas. */
async function hitungTotal() {
  const [total, perJenisKelas, terbaru] = await Promise.all([
    query('SELECT COUNT(*) AS total FROM pendaftar'),
    query('SELECT jenis_kelas, COUNT(*) AS total FROM pendaftar GROUP BY jenis_kelas'),
    query(`${SELECT} ORDER BY p.created_at DESC, p.id_pendaftar DESC LIMIT 5`),
  ]);
  const byJenis = Object.fromEntries(perJenisKelas.rows.map((r) => [r.jenis_kelas, Number(r.total)]));
  return {
    totalPeserta: Number(total.rows[0].total),
    private: byJenis.Private || 0,
    reguler: byJenis.Reguler || 0,
    terbaru: terbaru.rows.map(toJSON),
  };
}

module.exports = { JENIS_KELAS, JENIS_KELAMIN, STATUS, findAll, findById, create, updateStatus, remove, hitungTotal };
