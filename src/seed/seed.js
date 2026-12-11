const Admin = require('../models/Admin');
const Program = require('../models/Program');
const Achievement = require('../models/Achievement');
const data = require('./data');
const { query } = require('../config/db');

/**
 * Dijalankan otomatis saat server start:
 * - Membuat akun admin pertama jika belum ada (ADMIN_USERNAME / ADMIN_PASSWORD).
 * - Mengisi program & achievement contoh jika koleksinya masih kosong
 *   (matikan dengan SEED_SAMPLE_DATA=false).
 */
async function ensureSeed() {
  if ((await Admin.count()) === 0) {
    const username = process.env.ADMIN_USERNAME || 'admin';
    let password = process.env.ADMIN_PASSWORD;
    if (!password) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('ADMIN_PASSWORD wajib diisi di production untuk membuat akun admin pertama.');
      }
      password = 'admin12345';
      console.warn(`⚠️  ADMIN_PASSWORD kosong — akun admin dev dibuat: ${username} / ${password}`);
    }
    if (process.env.NODE_ENV === 'production' && password.length < 8) {
      throw new Error('ADMIN_PASSWORD minimal 8 karakter.');
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error('ADMIN_PASSWORD maksimal 72 byte (batas bcrypt).');
    }
    await Admin.create({ username, password, namaLengkap: process.env.ADMIN_NAMA || 'Pemilik Bimbel Wanda' });
    console.log(`Akun admin "${username}" dibuat.`);
  }

  if (process.env.SEED_SAMPLE_DATA === 'false') return;
  const { rows } = await query('SELECT MIN(id_admin) AS id FROM admin');
  const idAdmin = rows[0].id;

  if ((await Program.count()) === 0) {
    for (const program of data.programs) await Program.create({ ...program, idAdmin });
    console.log(`Seed: ${data.programs.length} program contoh ditambahkan.`);
  }
  if ((await Achievement.count()) === 0) {
    for (const achievement of data.achievements) await Achievement.create({ ...achievement, idAdmin });
    console.log(`Seed: ${data.achievements.length} achievement contoh ditambahkan.`);
  }
}

module.exports = { ensureSeed };
