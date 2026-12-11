const Pendaftar = require('../models/Pendaftar');
const Program = require('../models/Program');
const { ok, fail, getPagination, paginationMeta } = require('../utils/response');
const { notifyPendaftar } = require('../utils/telegram');
const { MAX_INT } = require('../middlewares/validate');

const PUBLIC_FIELDS = ['namaLengkap', 'jenisKelamin', 'asalSekolah', 'kelas', 'jenisKelas', 'noTelepon', 'email', 'alamat'];

const toId = (raw) => {
  const id = typeof raw === 'number' || typeof raw === 'string' ? Number(raw) : NaN;
  return Number.isInteger(id) && id >= 1 && id <= MAX_INT ? id : null;
};

// POST /api/pendaftar (publik — form pendaftaran online)
exports.submitPendaftaran = async (req, res) => {
  // Honeypot: bot spam biasanya mengisi field tersembunyi "website".
  if (req.body.website) return ok(res, { id: 0 }, 'Pendaftaran berhasil dikirim', 201);

  const data = Object.fromEntries(PUBLIC_FIELDS.filter((f) => req.body[f] !== undefined).map((f) => [f, req.body[f]]));
  const idProgram = toId(req.body.idProgram);
  const program = idProgram ? await Program.findById(idProgram) : null;
  if (!program) return fail(res, 400, 'Program belajar yang dipilih tidak ditemukan');
  data.idProgram = program.id;

  const pendaftar = await Pendaftar.create(data); // status selalu 'Baru' (default tabel)
  notifyPendaftar(pendaftar); // tidak ditunggu, agar respons tetap cepat

  return ok(
    res,
    { id: pendaftar.id, namaLengkap: pendaftar.namaLengkap, namaProgram: pendaftar.namaProgram, status: pendaftar.status },
    'Pendaftaran berhasil dikirim',
    201,
  );
};

// GET /api/pendaftar?page&limit&search&jenisKelas&idProgram&status (admin) — melihat, mencari, memfilter
exports.getAllPendaftar = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filters = {
    search: req.query.search,
    jenisKelas: Pendaftar.JENIS_KELAS.includes(req.query.jenisKelas) ? req.query.jenisKelas : undefined,
    idProgram: toId(req.query.idProgram) || undefined,
    status: Pendaftar.STATUS.includes(req.query.status) ? req.query.status : undefined,
  };
  const { items, total } = await Pendaftar.findAll(filters, { limit, skip });
  return ok(res, { pendaftar: items, pagination: paginationMeta(page, limit, total) });
};

// GET /api/pendaftar/:id (admin)
exports.getPendaftarById = async (req, res) => {
  const pendaftar = await Pendaftar.findById(req.params.id);
  if (!pendaftar) return fail(res, 404, 'Pendaftar tidak ditemukan');
  return ok(res, pendaftar);
};

// PATCH /api/pendaftar/:id/status (admin) — body { status: 'Baru' | 'Aktif' | 'Selesai' }
exports.updateStatusPendaftar = async (req, res) => {
  const pendaftar = await Pendaftar.updateStatus(req.params.id, req.body.status);
  if (!pendaftar) return fail(res, 404, 'Pendaftar tidak ditemukan');
  return ok(res, pendaftar, `Status pendaftar diubah menjadi ${pendaftar.status}`);
};

// DELETE /api/pendaftar/:id (admin)
exports.deletePendaftar = async (req, res) => {
  const deleted = await Pendaftar.remove(req.params.id);
  if (!deleted) return fail(res, 404, 'Pendaftar tidak ditemukan');
  return ok(res, undefined, 'Data pendaftar berhasil dihapus');
};
