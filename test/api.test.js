// Uji integrasi API. Default memakai PostgreSQL in-memory (pg-mem): npm test
// Uji ke PostgreSQL/Supabase asli (database KOSONG khusus tes!): TEST_DATABASE_URL=postgres://... npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || '';
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.TELEGRAM_BOT_TOKEN = '';
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'rahasia123';

const { connectDB, disconnectDB } = require('../src/config/db');
const { ensureSeed } = require('../src/seed/seed');
const app = require('../src/app');

let server;
let base;
let token;

async function api(method, path, body, auth = false) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  await connectDB();
  await ensureSeed();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server.close();
  await disconnectDB();
});

test('health check', async () => {
  const r = await api('GET', '/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.database, 'connected');
});

test('login: salah password ditolak, benar dapat token', async () => {
  assert.equal((await api('POST', '/auth/login', { username: 'admin', password: 'salah' })).status, 401);
  assert.equal((await api('POST', '/auth/login', {})).status, 400);
  const r = await api('POST', '/auth/login', { username: 'admin', password: 'rahasia123' });
  assert.equal(r.status, 200);
  assert.ok(r.body.data.token);
  assert.equal(r.body.data.user.password, undefined);
  token = r.body.data.token;
  const profile = await api('GET', '/auth/profile', null, true);
  assert.equal(profile.body.data.username, 'admin');
});

test('program_belajar: publik bisa baca, admin bisa CRUD (id_admin terisi)', async () => {
  const list = await api('GET', '/programs');
  assert.equal(list.body.data.programs.length, 4);
  assert.ok(list.body.data.programs[0].id);
  assert.equal(list.body.data.programs[0].idAdmin, 1);

  assert.equal((await api('POST', '/programs', { namaProgram: 'X', jenjang: 'SD' })).status, 401);
  assert.equal((await api('POST', '/programs', { namaProgram: '' }, true)).status, 400);

  const created = await api('POST', '/programs', { namaProgram: 'Tes Program', jenjang: 'SMP', biaya: '450000.50', jadwal: 'Sabtu' }, true);
  assert.equal(created.status, 201);
  assert.equal(created.body.data.biaya, 450000.5);
  assert.equal(created.body.data.idAdmin, 1);
  const id = created.body.data.id;

  const updated = await api('PUT', `/programs/${id}`, { biaya: 475000 }, true);
  assert.equal(updated.body.data.biaya, 475000);
  assert.equal(updated.body.data.namaProgram, 'Tes Program');

  assert.equal((await api('GET', '/programs?search=tes')).body.data.programs.length, 1);
  assert.equal((await api('GET', '/programs?jenjang=SMA')).body.data.programs.length, 2);

  assert.equal((await api('DELETE', `/programs/${id}`, null, true)).status, 200);
  assert.equal((await api('GET', `/programs/${id}`)).status, 404);
  assert.equal((await api('GET', '/programs/bukan-id')).status, 404);
  assert.equal((await api('GET', '/programs/99999')).status, 404);
  assert.equal((await api('PUT', '/programs/99999', { namaProgram: 'X' }, true)).status, 404);
});

test('achievement: validasi foto & CRUD', async () => {
  const bad = await api('POST', '/achievements', { judulAchievement: 'B', foto: 'javascript:alert(1)' }, true);
  assert.equal(bad.status, 400);
  assert.equal((await api('POST', '/achievements', { judulAchievement: 'B', tanggalRaih: '2026-13-40' }, true)).status, 400);

  const created = await api(
    'POST',
    '/achievements',
    { judulAchievement: 'Juara Lomba', kategori: 'Akademik', tanggalRaih: '2026-03-01', foto: 'data:image/png;base64,iVBORw0KGgo=' },
    true,
  );
  assert.equal(created.status, 201);
  assert.equal(created.body.data.tanggalRaih, '2026-03-01');
  assert.equal(created.body.data.idAdmin, 1);
  // Storage belum dikonfigurasi -> foto tetap data URL
  assert.ok(created.body.data.foto.startsWith('data:image/png'));
  const filtered = await api('GET', '/achievements?kategori=Akademik');
  assert.equal(filtered.body.data.achievements.length, 3);
  const edited = await api('PUT', `/achievements/${created.body.data.id}`, { judulAchievement: 'Juara 1 Lomba', tanggalRaih: '' }, true);
  assert.equal(edited.body.data.judulAchievement, 'Juara 1 Lomba');
  assert.equal(edited.body.data.tanggalRaih, '');
  assert.equal((await api('DELETE', `/achievements/${created.body.data.id}`, null, true)).status, 200);
});

const DAFTAR = {
  namaLengkap: 'Dewi',
  jenisKelamin: 'Perempuan',
  asalSekolah: 'SMP Negeri 1',
  kelas: '8 SMP',
  jenisKelas: 'Private',
  noTelepon: '0812-3456-7890',
  idProgram: 2,
};

test('pendaftar: publik daftar, admin lihat/cari/filter/hapus, total peserta', async () => {
  assert.equal((await api('POST', '/pendaftar', { namaLengkap: 'Tanpa data lain' })).status, 400);
  assert.equal((await api('POST', '/pendaftar', { ...DAFTAR, jenisKelas: 'Kilat' })).status, 400);
  assert.equal((await api('POST', '/pendaftar', { ...DAFTAR, idProgram: 99999 })).status, 400);

  const daftar = await api('POST', '/pendaftar', { ...DAFTAR, status: 'Selesai' }); // status harus diabaikan
  assert.equal(daftar.status, 201);
  assert.equal(daftar.body.data.status, 'Baru');
  assert.equal(daftar.body.data.namaProgram, 'Bimbingan Belajar SMP');

  await api('POST', '/pendaftar', { ...DAFTAR, namaLengkap: 'Eko', jenisKelamin: 'Laki-laki', jenisKelas: 'Reguler', idProgram: 1 });

  assert.equal((await api('GET', '/pendaftar')).status, 401);
  const list = await api('GET', '/pendaftar', null, true);
  assert.equal(list.body.data.pendaftar.length, 2);
  assert.equal(list.body.data.pendaftar[1].asalSekolah, 'SMP Negeri 1');
  assert.equal(list.body.data.pendaftar[1].namaProgram, 'Bimbingan Belajar SMP');
  assert.equal((await api('GET', '/pendaftar?search=dew', null, true)).body.data.pendaftar.length, 1);
  assert.equal((await api('GET', '/pendaftar?jenisKelas=Reguler', null, true)).body.data.pendaftar.length, 1);
  assert.equal((await api('GET', '/pendaftar?idProgram=2', null, true)).body.data.pendaftar.length, 1);

  // Honeypot: tidak tersimpan
  assert.equal((await api('POST', '/pendaftar', { ...DAFTAR, website: 'spam.example' })).status, 201);

  const stats = await api('GET', '/stats', null, true);
  assert.equal(stats.body.data.totalPeserta, 2);
  assert.equal(stats.body.data.pesertaPrivate, 1);
  assert.equal(stats.body.data.pesertaReguler, 1);
  assert.equal(stats.body.data.totalProgram, 4);
  assert.equal(stats.body.data.pendaftarTerbaru.length, 2);

  // Agregasi: program dihapus, data pendaftar tetap ada.
  const p = await api('POST', '/programs', { namaProgram: 'Sementara', jenjang: 'SD' }, true);
  const d = await api('POST', '/pendaftar', { ...DAFTAR, namaLengkap: 'Fajar', idProgram: p.body.data.id });
  await api('DELETE', `/programs/${p.body.data.id}`, null, true);
  const detail = await api('GET', `/pendaftar/${d.body.data.id}`, null, true);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.idProgram, null);
  assert.equal((await api('DELETE', `/pendaftar/${d.body.data.id}`, null, true)).status, 200);
  assert.equal((await api('GET', `/pendaftar/${d.body.data.id}`, null, true)).status, 404);

  // Endpoint lama sudah tidak ada
  assert.equal((await api('PUT', `/pendaftar/${daftar.body.data.id}/status`, { status: 'Aktif' }, true)).status, 404);
  assert.equal((await api('POST', '/pesan', { nama: 'a', kontak: 'b', pesan: 'c' })).status, 404);
});

test('pendaftar: admin mengubah status (Baru -> Aktif -> Selesai) dan memfilter per status', async () => {
  const d = await api('POST', '/pendaftar', { ...DAFTAR, namaLengkap: 'Gita' });
  const id = d.body.data.id;
  assert.equal((await api('PATCH', `/pendaftar/${id}/status`, { status: 'Aktif' })).status, 401);
  assert.equal((await api('PATCH', `/pendaftar/${id}/status`, { status: 'Lulus' }, true)).status, 400);
  assert.equal((await api('PATCH', '/pendaftar/99999/status', { status: 'Aktif' }, true)).status, 404);

  const aktif = await api('PATCH', `/pendaftar/${id}/status`, { status: 'Aktif' }, true);
  assert.equal(aktif.status, 200);
  assert.equal(aktif.body.data.status, 'Aktif');
  const list = await api('GET', '/pendaftar?status=Aktif', null, true);
  assert.deepEqual(list.body.data.pendaftar.map((p) => p.id), [id]);
  assert.equal((await api('PATCH', `/pendaftar/${id}/status`, { status: 'Selesai' }, true)).body.data.status, 'Selesai');
  assert.equal((await api('DELETE', `/pendaftar/${id}`, null, true)).status, 200);
});

test('keamanan: SQL injection tidak berpengaruh', async () => {
  // Login bypass klasik
  for (const username of ["admin' OR '1'='1", "admin'--", "' OR 1=1 --"]) {
    assert.equal((await api('POST', '/auth/login', { username, password: "x' OR '1'='1" })).status, 401, username);
  }
  // Pencarian & filter: payload diperlakukan sebagai teks biasa (query berparameter)
  const cari = await api('GET', `/pendaftar?search=${encodeURIComponent("' OR 1=1 --")}`, null, true);
  assert.equal(cari.status, 200);
  assert.equal(cari.body.data.pendaftar.length, 0);
  const drop = await api('GET', `/programs?search=${encodeURIComponent("'; DROP TABLE program_belajar; --")}`);
  assert.equal(drop.status, 200);
  assert.equal(drop.body.data.programs.length, 0);
  assert.equal((await api('GET', `/achievements?kategori=${encodeURIComponent("x' UNION SELECT * FROM admin --")}`)).status, 200);
  // Parameter :id bukan angka langsung 404
  assert.equal((await api('GET', `/pendaftar/${encodeURIComponent('1 OR 1=1')}`, null, true)).status, 404);
  assert.equal((await api('GET', `/programs/${encodeURIComponent('1;DROP TABLE admin')}`)).status, 404);
  // Input berbahaya tersimpan apa adanya sebagai teks, tabel tetap utuh
  const p = await api('POST', '/programs', { namaProgram: "Robert'); DROP TABLE pendaftar;--", jenjang: 'SD' }, true);
  assert.equal(p.status, 201);
  assert.equal(p.body.data.namaProgram, "Robert'); DROP TABLE pendaftar;--");
  assert.equal((await api('GET', '/pendaftar', null, true)).status, 200);
  assert.equal((await api('DELETE', `/programs/${p.body.data.id}`, null, true)).status, 200);
});

test('keamanan: batas ukuran payload & validasi file foto', async () => {
  // Endpoint biasa: maks 10 KB
  const besar = await api('POST', '/pendaftar', { ...DAFTAR, alamat: 'x'.repeat(11 * 1024) });
  assert.equal(besar.status, 413);
  assert.match(besar.body.message, /maks 10 KB/);
  assert.equal((await api('POST', '/auth/login', { username: 'a'.repeat(20000), password: 'x' })).status, 413);

  const PNG = 'data:image/png;base64,iVBORw0KGgo=';
  const foto = (f) => api('POST', '/achievements', { judulAchievement: 'Uji foto', foto: f }, true);
  // Ekstensi di luar JPG/PNG/WebP ditolak (sama dengan frontend)
  assert.equal((await foto('data:image/gif;base64,R0lGODlhAQABAAAAACw=')).status, 400);
  assert.equal((await foto('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).status, 400);
  assert.equal((await foto('data:application/pdf;base64,JVBERi0xLjQ=')).status, 400);
  // Label MIME dipalsukan: isi file bukan PNG
  const palsu = await foto(`data:image/png;base64,${Buffer.from('<?php echo 1; ?>').toString('base64')}`);
  assert.equal(palsu.status, 400);
  assert.match(palsu.body.message, /bukan gambar/);
  // > 1 MB ditolak; body > 1,5 MB ditolak parser
  const lebih = Buffer.alloc(1024 * 1024 + 10);
  lebih.writeUInt32BE(0x89504e47, 0);
  assert.equal((await foto(`data:image/png;base64,${lebih.toString('base64')}`)).status, 400);
  assert.equal((await foto(`data:image/png;base64,${'A'.repeat(1600 * 1024)}`)).status, 413);
  // Foto valid tetap diterima
  const ok = await foto(PNG);
  assert.equal(ok.status, 201);
  assert.equal((await api('DELETE', `/achievements/${ok.body.data.id}`, null, true)).status, 200);
});

test('ganti password admin', async () => {
  assert.equal((await api('PUT', '/auth/password', { passwordLama: 'salah', passwordBaru: 'passwordbaru1' }, true)).status, 400);
  assert.equal((await api('PUT', '/auth/password', { passwordLama: 'rahasia123', passwordBaru: 'passwordbaru1' }, true)).status, 200);
  assert.equal((await api('POST', '/auth/login', { username: 'admin', password: 'rahasia123' })).status, 401);
  assert.equal((await api('POST', '/auth/login', { username: 'admin', password: 'passwordbaru1' })).status, 200);
});

test('request tanpa body & input di luar batas tidak menyebabkan 500', async () => {
  // Tanpa body JSON sama sekali (Express 5 -> req.body undefined)
  const raw = (method, path) => fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
  assert.equal((await raw('PUT', '/programs/1')).status, 200);
  assert.equal((await raw('POST', '/pendaftar')).status, 400);

  assert.equal((await api('POST', '/programs', { namaProgram: 'a', jenjang: 'x'.repeat(40) }, true)).status, 400);
  assert.equal((await api('POST', '/programs', { namaProgram: 'a', jenjang: 'SD', biaya: 1e12 }, true)).status, 400);
  for (const idProgram of [99999999999, '0', 'pilih', [], [1, 2]]) {
    const r = await api('POST', '/pendaftar', { ...DAFTAR, idProgram });
    assert.equal(r.status, 400, `idProgram ${JSON.stringify(idProgram)}`);
  }
  assert.equal((await api('GET', '/pendaftar?idProgram=abc&jenisKelas=xx', null, true)).status, 200);

  // Batas bcrypt 72 byte: 40 emoji = 40 "karakter" tapi 160 byte.
  const longPw = await api('PUT', '/auth/password', { passwordLama: 'x', passwordBaru: '😀'.repeat(40) }, true);
  assert.equal(longPw.status, 400);

  // /api/stats hanya GET
  assert.equal((await api('POST', '/stats', {}, true)).status, 404);
});

test('dokumentasi Swagger tersedia', async () => {
  const spec = await api('GET', '/docs.json');
  assert.equal(spec.status, 200);
  assert.equal(spec.body.openapi, '3.0.3');
  assert.ok(spec.body.paths['/api/programs']);
  const ui = await fetch(`${base}/docs/`);
  assert.equal(ui.status, 200);
  assert.match(await ui.text(), /swagger-ui/i);
});
