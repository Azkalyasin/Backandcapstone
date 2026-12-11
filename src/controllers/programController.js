const Program = require('../models/Program');
const { ok, fail, getPagination, paginationMeta } = require('../utils/response');

const FIELDS = ['namaProgram', 'deskripsi', 'jenjang', 'biaya', 'jadwal'];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// GET /api/programs?page&limit&search&jenjang
exports.getAllPrograms = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { items, total } = await Program.findAll({ search: req.query.search, jenjang: req.query.jenjang }, { limit, skip });
  return ok(res, { programs: items, pagination: paginationMeta(page, limit, total) });
};

// GET /api/programs/:id
exports.getProgramById = async (req, res) => {
  const program = await Program.findById(req.params.id);
  if (!program) return fail(res, 404, 'Program tidak ditemukan');
  return ok(res, program);
};

// POST /api/programs (admin) — id_admin diisi dari admin yang login
exports.createProgram = async (req, res) => {
  const program = await Program.create({ ...pick(req.body), idAdmin: req.admin.id });
  return ok(res, program, 'Program berhasil ditambahkan', 201);
};

// PUT /api/programs/:id (admin)
exports.updateProgram = async (req, res) => {
  const program = await Program.update(req.params.id, pick(req.body));
  if (!program) return fail(res, 404, 'Program tidak ditemukan');
  return ok(res, program, 'Program berhasil diperbarui');
};

// DELETE /api/programs/:id (admin)
exports.deleteProgram = async (req, res) => {
  const deleted = await Program.remove(req.params.id);
  if (!deleted) return fail(res, 404, 'Program tidak ditemukan');
  return ok(res, undefined, 'Program berhasil dihapus');
};
