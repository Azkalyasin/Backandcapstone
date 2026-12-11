const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const pendaftarController = require('../controllers/pendaftarController');
const { JENIS_KELAS, JENIS_KELAMIN, STATUS } = require('../models/Pendaftar');
const { requireAuth } = require('../middlewares/auth');
const { validate, validId } = require('../middlewares/validate');

const router = express.Router();

// Cegah spam pendaftaran: 20 kiriman per jam per IP.
const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Terlalu banyak pendaftaran dari perangkat ini. Coba lagi nanti.' },
});

// Publik: POST /api/pendaftar — daftar()
router.post(
  '/',
  submitLimiter,
  body('namaLengkap').isString().trim().notEmpty().withMessage('Nama lengkap wajib diisi').isLength({ max: 120 }).withMessage('Nama lengkap maksimal 120 karakter'),
  body('jenisKelamin').isIn(JENIS_KELAMIN).withMessage('Pilih jenis kelamin'),
  body('asalSekolah').isString().trim().notEmpty().withMessage('Asal sekolah wajib diisi').isLength({ max: 120 }).withMessage('Asal sekolah maksimal 120 karakter'),
  body('kelas').isString().trim().notEmpty().withMessage('Kelas wajib diisi').isLength({ max: 30 }).withMessage('Kelas maksimal 30 karakter'),
  body('jenisKelas').isIn(JENIS_KELAS).withMessage('Pilih jenis kelas: Private atau Reguler'),
  body('noTelepon')
    .isString().trim().notEmpty().withMessage('Nomor HP/WhatsApp wajib diisi')
    .matches(/^\+?[0-9\s-]{9,20}$/).withMessage('Nomor HP/WhatsApp tidak valid'),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('Email tidak valid').isLength({ max: 120 }),
  body('alamat').optional().isString().isLength({ max: 500 }).withMessage('Alamat maksimal 500 karakter'),
  // idProgram dicek di controller (harus program yang ada).
  validate,
  pendaftarController.submitPendaftaran,
);

// Admin: kelolaDataPendaftar() — melihat, mencari/memfilter, mengubah status, menghapus
router.get('/', requireAuth, pendaftarController.getAllPendaftar);
router.get('/:id', requireAuth, validId, pendaftarController.getPendaftarById);
router.patch(
  '/:id/status',
  requireAuth,
  validId,
  body('status').isIn(STATUS).withMessage('Status harus Baru, Aktif, atau Selesai'),
  validate,
  pendaftarController.updateStatusPendaftar,
);
router.delete('/:id', requireAuth, validId, pendaftarController.deletePendaftar);

module.exports = router;
