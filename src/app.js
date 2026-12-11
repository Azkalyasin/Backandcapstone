const express = require('express');
const cors = require('cors');
const { isConnected, query } = require('./config/db');

const app = express();

// Di Render/Railway/Vercel, request lewat proxy — perlu agar rate-limit membaca IP asli.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Header keamanan dasar (hasil pentest): cegah MIME sniffing, clickjacking, dan kebocoran referrer.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  next();
});

// CORS: batasi ke domain frontend lewat CORS_ORIGIN (pisahkan dengan koma). Kosong = izinkan semua.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
if (!allowedOrigins.length && process.env.NODE_ENV === 'production') {
  console.warn('⚠️  CORS_ORIGIN kosong di production — API menerima request dari domain mana pun. Isi dengan URL frontend.');
}
app.use(
  cors({
    origin: allowedOrigins.length ? allowedOrigins : true,
  }),
);

// Batas ukuran body (SOP: ±10 KB). Pengecualian hanya untuk POST/PUT achievement yang membawa
// foto (data URL maks 1 MB ≈ 1,4 MB setelah base64), dibatasi 1,5 MB.
const BODY_LIMIT = '10kb';
const FOTO_BODY_LIMIT = '1500kb';
const FOTO_ROUTE = /^\/api\/achievements(\/\d+)?\/?$/;
const jsonKecil = express.json({ limit: BODY_LIMIT });
const jsonFoto = express.json({ limit: FOTO_BODY_LIMIT });
app.use((req, res, next) => {
  const bawaFoto = ['POST', 'PUT'].includes(req.method) && FOTO_ROUTE.test(req.path);
  return (bawaFoto ? jsonFoto : jsonKecil)(req, res, next);
});
app.use(express.urlencoded({ extended: false, limit: BODY_LIMIT }));
// Express 5: req.body bernilai undefined jika request tanpa body — samakan jadi objek kosong
// agar controller tidak crash (mis. PUT /api/programs/:id tanpa body).
app.use((req, res, next) => {
  if (req.body === undefined || req.body === null || typeof req.body !== 'object') req.body = {};
  next();
});

// Dokumentasi API (Swagger UI) di /api/docs, spesifikasi mentah di /api/docs.json.
// Default: aktif di development, mati di production. Paksa dengan API_DOCS=true / API_DOCS=false.
const docsEnabled = process.env.API_DOCS
  ? process.env.API_DOCS === 'true'
  : process.env.NODE_ENV !== 'production';
if (docsEnabled) {
  const swaggerUi = require('swagger-ui-express');
  const openapi = require('./docs/openapi');
  app.get('/api/docs.json', (req, res) => res.json(openapi));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    // Tanpa persistAuthorization: token admin tidak disimpan di localStorage browser.
    swaggerUi.setup(openapi, { customSiteTitle: 'API Bimbel Wanda' }),
  );
}

// Health check endpoint
// (Juga berguna untuk ping berkala agar server Render & project Supabase tidak tidur.)
app.get('/api/health', async (req, res) => {
  let database = 'disconnected';
  if (isConnected()) {
    try {
      await query('SELECT 1');
      database = 'connected';
    } catch {
      database = 'error';
    }
  }
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'OK' : 'ERROR',
    message: healthy ? 'Server Bimbel Wanda berjalan dengan baik' : 'Server berjalan, tetapi database tidak dapat diakses',
    database,
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/programs', require('./routes/programRoutes'));
app.use('/api/achievements', require('./routes/achievementRoutes'));
app.use('/api/pendaftar', require('./routes/pendaftarRoutes'));
app.get('/api/stats', require('./middlewares/auth').requireAuth, require('./controllers/statsController').getStats);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Endpoint tidak ditemukan',
  });
});

// Error handler (Express 5 otomatis meneruskan error dari fungsi async ke sini)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    const batas = err.limit >= 1024 * 1024 ? `${(err.limit / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.round(err.limit / 1024)} KB`;
    return res.status(413).json({ status: 'error', message: `Ukuran data terlalu besar (maks ${batas})` });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ status: 'error', message: 'Format JSON tidak valid' });
  }
  // Kode error PostgreSQL: https://www.postgresql.org/docs/current/errcodes-appendix.html
  if (err.code === '23505') {
    return res.status(409).json({ status: 'error', message: 'Data sudah ada' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ status: 'error', message: 'Data terkait tidak ditemukan' });
  }
  if (['23502', '23514', '22P02', '22001', '22003', '22007', '22008'].includes(err.code)) {
    return res.status(400).json({ status: 'error', message: 'Data tidak valid' });
  }

  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    status: 'error',
    message: status < 500 ? err.message : 'Terjadi kesalahan pada server',
  });
});

module.exports = app;
