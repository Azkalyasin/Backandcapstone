const Achievement = require('../models/Achievement');
const { ok, fail, getPagination, paginationMeta } = require('../utils/response');
const { resolveFoto, deleteByUrl } = require('../utils/storage');

const FIELDS = ['judulAchievement', 'deskripsi', 'kategori', 'tanggalRaih', 'foto'];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// GET /api/achievements?page&limit&search&kategori
exports.getAllAchievements = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { items, total } = await Achievement.findAll({ search: req.query.search, kategori: req.query.kategori }, { limit, skip });
  return ok(res, { achievements: items, pagination: paginationMeta(page, limit, total) });
};

// GET /api/achievements/:id
exports.getAchievementById = async (req, res) => {
  const achievement = await Achievement.findById(req.params.id);
  if (!achievement) return fail(res, 404, 'Achievement tidak ditemukan');
  return ok(res, achievement);
};

// POST /api/achievements (admin) — foto data URL di-upload ke Supabase Storage
exports.createAchievement = async (req, res) => {
  const data = { ...pick(req.body), idAdmin: req.admin.id };
  if (data.foto) data.foto = await resolveFoto(data.foto);
  const achievement = await Achievement.create(data);
  return ok(res, achievement, 'Achievement berhasil ditambahkan', 201);
};

// PUT /api/achievements/:id (admin)
exports.updateAchievement = async (req, res) => {
  const existing = await Achievement.findById(req.params.id);
  if (!existing) return fail(res, 404, 'Achievement tidak ditemukan');

  const data = pick(req.body);
  const fotoBerubah = data.foto !== undefined && data.foto !== existing.foto;
  if (fotoBerubah) data.foto = await resolveFoto(data.foto);
  const achievement = await Achievement.update(req.params.id, data);
  // Foto diganti/dihapus -> bersihkan file lama di Storage.
  if (fotoBerubah) await deleteByUrl(existing.foto);
  return ok(res, achievement, 'Achievement berhasil diperbarui');
};

// DELETE /api/achievements/:id (admin)
exports.deleteAchievement = async (req, res) => {
  const deleted = await Achievement.remove(req.params.id);
  if (!deleted) return fail(res, 404, 'Achievement tidak ditemukan');
  await deleteByUrl(deleted.foto);
  return ok(res, undefined, 'Achievement berhasil dihapus');
};
