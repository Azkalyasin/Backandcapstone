const Program = require('../models/Program');
const Achievement = require('../models/Achievement');
const Pendaftar = require('../models/Pendaftar');
const { ok } = require('../utils/response');

// GET /api/stats (admin) — lihatTotalPeserta(): ringkasan untuk dashboard
exports.getStats = async (req, res) => {
  const [peserta, totalProgram, totalAchievement] = await Promise.all([
    Pendaftar.hitungTotal(),
    Program.count(),
    Achievement.count(),
  ]);
  return ok(res, {
    totalPeserta: peserta.totalPeserta,
    pesertaPrivate: peserta.private,
    pesertaReguler: peserta.reguler,
    totalProgram,
    totalAchievement,
    pendaftarTerbaru: peserta.terbaru,
  });
};
