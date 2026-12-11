// Membuat Postman Collection (v2.1) dari spesifikasi OpenAPI (src/docs/openapi.js).
// Jalankan ulang setiap kali endpoint berubah:
//   node scripts/export-postman.js [file-output]
// Default output: ../docs/testing/api/Bimbel_Wanda_API.postman_collection.json
//
// Urutan request dibuat agar collection bisa dijalankan otomatis dari atas ke bawah
// (Postman "Run collection" atau `npx newman run <file> --env-var adminPassword=...`):
// login -> CRUD program -> CRUD achievement -> pendaftaran & kelola pendaftar -> uji keamanan -> logout.

const fs = require('fs');
const path = require('path');
const spec = require('../src/docs/openapi');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '../../docs/testing/api/Bimbel_Wanda_API.postman_collection.json'));

const example = (p, method) => spec.paths[p]?.[method]?.requestBody?.content?.['application/json']?.example;
const summary = (p, method) => spec.paths[p]?.[method]?.summary || `${method.toUpperCase()} ${p}`;

/**
 * Satu request Postman.
 * @param {object} o
 *   name, method, path ('/api/...', boleh berisi {{var}}), query, body, auth (pakai token admin),
 *   expect (kode HTTP yang diharapkan), save ({ variabel: 'jalur.di.respons' }), raw (body string mentah)
 */
function req({ name, method, path: p, query = [], body, raw, auth = false, expect = 200, save = {} }) {
  const exec = [
    `pm.test('HTTP ${expect}', () => pm.response.to.have.status(${expect}));`,
    "pm.test('Respons JSON', () => pm.response.to.be.json);",
  ];
  for (const [variable, jalur] of Object.entries(save)) {
    exec.push(`if (pm.response.code === ${expect}) pm.collectionVariables.set('${variable}', pm.response.json().${jalur});`);
  }
  const segments = p.replace(/^\//, '').split('/');
  return {
    name,
    event: [{ listen: 'test', script: { type: 'text/javascript', exec } }],
    request: {
      method: method.toUpperCase(),
      header: [{ key: 'Content-Type', value: 'application/json' }],
      ...(auth ? { auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] } } : { auth: { type: 'noauth' } }),
      ...(body !== undefined || raw !== undefined
        ? { body: { mode: 'raw', raw: raw ?? JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } } }
        : {}),
      url: {
        raw: `{{baseUrl}}/${segments.join('/')}${query.length ? `?${query.map((q) => `${q.key}=${q.value}`).join('&')}` : ''}`,
        host: ['{{baseUrl}}'],
        path: segments,
        ...(query.length ? { query } : {}),
      },
    },
  };
}

const folder = (name, item) => ({ name, item });
const login = { username: '{{adminUsername}}', password: '{{adminPassword}}' };

const collection = {
  info: {
    name: spec.info.title,
    description:
      'Koleksi request REST API Bimbel Wanda, dibuat otomatis dari spesifikasi OpenAPI ' +
      '(backend/scripts/export-postman.js). Isi variabel `baseUrl`, `adminUsername`, dan `adminPassword` ' +
      'sesuai lingkungan uji (JANGAN pakai database production). Jalankan berurutan dari atas: request ' +
      'Login menyimpan token ke variabel `token`, request Tambah menyimpan ID untuk request berikutnya.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:5000', description: 'URL server backend (tanpa /api)' },
    { key: 'adminUsername', value: 'admin' },
    { key: 'adminPassword', value: '', description: 'Isi sesuai ADMIN_PASSWORD di backend/.env (lingkungan uji)' },
    { key: 'token', value: '' },
    { key: 'programId', value: '' },
    { key: 'achievementId', value: '' },
    { key: 'pendaftarId', value: '' },
  ],
  item: [
    folder('Health', [req({ name: summary('/api/health', 'get'), method: 'get', path: '/api/health' })]),
    folder('Auth', [
      req({ name: 'Login admin (simpan token)', method: 'post', path: '/api/auth/login', body: login, save: { token: 'data.token' } }),
      req({ name: summary('/api/auth/profile', 'get'), method: 'get', path: '/api/auth/profile', auth: true }),
    ]),
    folder('Program', [
      req({ name: 'Daftar program (publik, paginasi)', method: 'get', path: '/api/programs', query: [{ key: 'page', value: '1' }, { key: 'limit', value: '10' }] }),
      req({ name: 'Tambah program 🔒', method: 'post', path: '/api/programs', auth: true, body: example('/api/programs', 'post'), expect: 201, save: { programId: 'data.id' } }),
      req({ name: 'Detail program', method: 'get', path: '/api/programs/{{programId}}' }),
      req({ name: 'Ubah program 🔒', method: 'put', path: '/api/programs/{{programId}}', auth: true, body: example('/api/programs/{id}', 'put') }),
      req({ name: 'Hapus program 🔒', method: 'delete', path: '/api/programs/{{programId}}', auth: true }),
    ]),
    folder('Achievement', [
      req({ name: 'Daftar achievement (publik, paginasi)', method: 'get', path: '/api/achievements', query: [{ key: 'page', value: '1' }, { key: 'limit', value: '9' }] }),
      req({ name: 'Tambah achievement 🔒', method: 'post', path: '/api/achievements', auth: true, body: example('/api/achievements', 'post'), expect: 201, save: { achievementId: 'data.id' } }),
      req({ name: 'Detail achievement', method: 'get', path: '/api/achievements/{{achievementId}}' }),
      req({ name: 'Ubah achievement 🔒', method: 'put', path: '/api/achievements/{{achievementId}}', auth: true, body: example('/api/achievements/{id}', 'put') }),
      req({ name: 'Hapus achievement 🔒', method: 'delete', path: '/api/achievements/{{achievementId}}', auth: true }),
    ]),
    folder('Pendaftar', [
      req({ name: 'Kirim pendaftaran (publik)', method: 'post', path: '/api/pendaftar', body: { ...example('/api/pendaftar', 'post'), idProgram: 1 }, expect: 201, save: { pendaftarId: 'data.id' } }),
      req({ name: 'Daftar pendaftar 🔒 (cari, filter, paginasi)', method: 'get', path: '/api/pendaftar', auth: true, query: [{ key: 'page', value: '1' }, { key: 'limit', value: '10' }, { key: 'status', value: 'Baru' }] }),
      req({ name: 'Detail pendaftar 🔒', method: 'get', path: '/api/pendaftar/{{pendaftarId}}', auth: true }),
      req({ name: 'Ubah status pendaftar 🔒', method: 'patch', path: '/api/pendaftar/{{pendaftarId}}/status', auth: true, body: example('/api/pendaftar/{id}/status', 'patch') }),
      req({ name: 'Hapus pendaftar 🔒', method: 'delete', path: '/api/pendaftar/{{pendaftarId}}', auth: true }),
    ]),
    folder('Stats', [req({ name: summary('/api/stats', 'get'), method: 'get', path: '/api/stats', auth: true })]),
    folder('Keamanan (harus ditolak)', [
      req({ name: 'Endpoint admin tanpa token -> 401', method: 'get', path: '/api/pendaftar', expect: 401 }),
      req({ name: 'Token palsu -> 401', method: 'get', path: '/api/stats', auth: false, expect: 401, query: [] }),
      req({ name: "SQL injection pada login -> 401", method: 'post', path: '/api/auth/login', body: { username: "admin' OR '1'='1", password: "x' OR '1'='1" }, expect: 401 }),
      req({ name: 'SQL injection pada pencarian -> 0 data', method: 'get', path: '/api/programs', query: [{ key: 'search', value: "%27%20OR%201%3D1%20--" }] }),
      req({ name: 'ID bukan angka -> 404', method: 'get', path: '/api/programs/1%20OR%201%3D1', expect: 404 }),
      req({ name: 'Payload > 10 KB -> 413', method: 'post', path: '/api/pendaftar', raw: JSON.stringify({ namaLengkap: 'x'.repeat(11 * 1024) }), expect: 413 }),
      req({ name: 'Foto GIF/bukan JPG-PNG-WebP -> 400', method: 'post', path: '/api/achievements', auth: true, body: { judulAchievement: 'Uji', foto: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }, expect: 400 }),
      req({ name: 'Status pendaftar tidak dikenal -> 400', method: 'patch', path: '/api/pendaftar/1/status', auth: true, body: { status: 'Lulus' }, expect: 400 }),
    ]),
    folder('Logout', [req({ name: summary('/api/auth/logout', 'post'), method: 'post', path: '/api/auth/logout', auth: true })]),
  ],
};

// "Token palsu": kirim header Authorization berisi token yang tidak valid.
const palsu = collection.item.find((f) => f.name.startsWith('Keamanan')).item[1].request;
palsu.auth = { type: 'bearer', bearer: [{ key: 'token', value: 'token.palsu.tidakvalid', type: 'string' }] };

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(collection, null, 2)}\n`);
const total = collection.item.reduce((n, f) => n + f.item.length, 0);
console.log(`Postman collection: ${total} request -> ${OUT}`);
