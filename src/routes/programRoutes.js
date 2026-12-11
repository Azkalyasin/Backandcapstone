const express = require('express');
const { body } = require('express-validator');
const programController = require('../controllers/programController');
const { requireAuth } = require('../middlewares/auth');
const { validate, validId } = require('../middlewares/validate');

const router = express.Router();

const rules = (isUpdate = false) => {
  const req = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    req(body('namaProgram')).isString().trim().notEmpty().withMessage('Nama program wajib diisi').isLength({ max: 120 }).withMessage('Nama program maksimal 120 karakter'),
    req(body('jenjang')).isString().trim().notEmpty().withMessage('Jenjang wajib diisi').isLength({ max: 30 }).withMessage('Jenjang maksimal 30 karakter'),
    body('deskripsi').optional().isString().isLength({ max: 1000 }).withMessage('Deskripsi maksimal 1000 karakter'),
    body('jadwal').optional().isString().trim().isLength({ max: 120 }).withMessage('Jadwal maksimal 120 karakter'),
    // NUMERIC(12,2): maks 9.999.999.999,99
    body('biaya').optional().isFloat({ min: 0, max: 9999999999 }).withMessage('Biaya harus angka positif yang wajar').toFloat(),
    validate,
  ];
};

// Publik
router.get('/', programController.getAllPrograms);
router.get('/:id', validId, programController.getProgramById);

// Admin
router.post('/', requireAuth, rules(), programController.createProgram);
router.put('/:id', requireAuth, validId, rules(true), programController.updateProgram);
router.delete('/:id', requireAuth, validId, programController.deleteProgram);

module.exports = router;
