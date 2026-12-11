const express = require('express');
const { body } = require('express-validator');
const achievementController = require('../controllers/achievementController');
const { requireAuth } = require('../middlewares/auth');
const { validate, validId } = require('../middlewares/validate');

const router = express.Router();

// Foto: data URL gambar JPG/PNG/WebP (maks 1 MB, 1 foto per achievement) atau URL http(s).
// Aturan sama dengan frontend (components/admin/AchievementForm.js).
const MAX_FOTO_BYTES = 1024 * 1024;
const MAX_FOTO_LENGTH = Math.ceil((MAX_FOTO_BYTES * 4) / 3) + 64; // panjang data URL setelah base64
const DATA_URL = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

// Cek isi file (magic bytes), bukan hanya label MIME yang dikirim klien.
const SIGNATURE = {
  png: (b) => b.length >= 8 && b.readUInt32BE(0) === 0x89504e47,
  jpeg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  jpg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  webp: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};

function cekFoto(v) {
  if (/^https?:\/\//.test(v)) return true;
  const m = DATA_URL.exec(v);
  if (!m) throw new Error('Format foto harus JPG, PNG, atau WebP');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_FOTO_BYTES) throw new Error('Ukuran foto maksimal 1 MB');
  if (!SIGNATURE[m[1]](buf)) throw new Error('Isi file bukan gambar yang valid');
  return true;
}

const rules = (isUpdate = false) => {
  const req = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    req(body('judulAchievement')).isString().trim().notEmpty().withMessage('Judul achievement wajib diisi').isLength({ max: 200 }).withMessage('Judul maksimal 200 karakter'),
    body('deskripsi').optional().isString().isLength({ max: 1500 }).withMessage('Deskripsi maksimal 1500 karakter'),
    body('kategori').optional().isString().trim().isLength({ max: 50 }).withMessage('Kategori maksimal 50 karakter'),
    body('tanggalRaih').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Tanggal raih tidak valid (YYYY-MM-DD)'),
    body('foto')
      .optional({ values: 'falsy' })
      .isString()
      .isLength({ max: MAX_FOTO_LENGTH })
      .withMessage('Ukuran foto maksimal 1 MB')
      .bail()
      .custom(cekFoto),
    validate,
  ];
};

// Publik
router.get('/', achievementController.getAllAchievements);
router.get('/:id', validId, achievementController.getAchievementById);

// Admin
router.post('/', requireAuth, rules(), achievementController.createAchievement);
router.put('/:id', requireAuth, validId, rules(true), achievementController.updateAchievement);
router.delete('/:id', requireAuth, validId, achievementController.deleteAchievement);

module.exports = router;
