// Spesifikasi OpenAPI 3.0 untuk REST API Bimbel Wanda.
// Ditampilkan oleh Swagger UI di /api/docs (lihat src/app.js).
// Jika menambah/mengubah endpoint, perbarui juga file ini.

const pkg = require('../../package.json');

// ---------- Helper kecil agar spesifikasi tidak berulang-ulang ----------
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema, example) => ({
  'application/json': example === undefined ? { schema } : { schema, example },
});
const idParam = (nama) => ({
  name: 'id',
  in: 'path',
  required: true,
  description: `ID ${nama}`,
  schema: { type: 'integer', minimum: 1 },
});
const pageParams = [
  { name: 'page', in: 'query', description: 'Nomor halaman (mulai 1)', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', description: 'Jumlah data per halaman (maks 100)', schema: { type: 'integer', minimum: 1, maximum: 100 } },
];
const search = (keterangan) => ({ name: 'search', in: 'query', description: keterangan, schema: { type: 'string' } });

/** Bungkus `data` dengan format respons sukses { status, message?, data }. */
const success = (dataSchema, description = 'Berhasil', message) => ({
  description,
  content: json({
    type: 'object',
    properties: {
      status: { type: 'string', example: 'success' },
      ...(message ? { message: { type: 'string', example: message } } : {}),
      ...(dataSchema ? { data: dataSchema } : {}),
    },
  }),
});
const list = (key, itemSchema) => ({
  type: 'object',
  properties: { [key]: { type: 'array', items: itemSchema }, pagination: ref('Pagination') },
});
const R = (name) => ({ $ref: `#/components/responses/${name}` });
const secured = [{ bearerAuth: [] }];

// ---------- Spesifikasi ----------
module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'API Bimbel Wanda',
    version: pkg.version,
    description: [
      'REST API website **Bimbel Wanda** (Express 5 + Supabase PostgreSQL).',
      '',
      '**Format respons** — semua endpoint mengembalikan JSON:',
      '- Sukses: `{ "status": "success", "message"?: string, "data"?: any }`',
      '- Gagal: `{ "status": "error", "message": string, "errors"?: [{ field, message }] }`',
      '',
      '**Autentikasi** — endpoint bergembok 🔒 butuh token JWT admin.',
      '1. Jalankan `POST /api/auth/login` lalu salin `data.token`.',
      '2. Klik tombol **Authorize** di kanan atas dan tempel token tersebut (tanpa kata "Bearer").',
      '',
      'Akun admin saat development (database in-memory): `admin` / `admin12345`.',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'Server ini' }],
  tags: [
    { name: 'Health', description: 'Cek status server & database' },
    { name: 'Auth', description: 'Login & akun admin' },
    { name: 'Program', description: 'Program belajar (baca: publik, kelola: admin)' },
    { name: 'Achievement', description: 'Prestasi siswa (baca: publik, kelola: admin)' },
    { name: 'Pendaftar', description: 'Pendaftaran online (kirim: publik, kelola: admin)' },
    { name: 'Stats', description: 'Total peserta & ringkasan dashboard admin' },
  ],

  paths: {
    // ===== Health =====
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek server & koneksi database',
        description: 'Juga dipakai untuk ping berkala agar Render & Supabase tidak tidur.',
        responses: {
          200: { description: 'Server & database normal', content: json(ref('Health')) },
          503: { description: 'Database tidak dapat diakses', content: json(ref('Health')) },
        },
      },
    },

    // ===== Auth =====
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login admin',
        description: 'Dibatasi 10 percobaan **gagal** per 15 menit per IP.',
        requestBody: {
          required: true,
          content: json(ref('LoginInput'), { username: 'admin', password: 'admin12345' }),
        },
        responses: {
          200: success(
            { type: 'object', properties: { token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' }, user: ref('Admin') } },
            'Login berhasil',
            'Login berhasil',
          ),
          400: R('ValidationError'),
          401: { description: 'Username atau password salah', content: json(ref('Error'), { status: 'error', message: 'Username atau password salah' }) },
          429: R('TooManyRequests'),
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout',
        description: 'JWT bersifat stateless — frontend cukup menghapus token yang disimpan.',
        security: secured,
        responses: { 200: success(null, 'Logout berhasil', 'Logout berhasil'), 401: R('Unauthorized') },
      },
    },
    '/api/auth/profile': {
      get: {
        tags: ['Auth'],
        summary: 'Profil admin yang sedang login',
        security: secured,
        responses: { 200: success(ref('Admin')), 401: R('Unauthorized') },
      },
    },
    '/api/auth/password': {
      put: {
        tags: ['Auth'],
        summary: 'Ganti password admin',
        security: secured,
        requestBody: {
          required: true,
          content: json(ref('ChangePasswordInput'), { passwordLama: 'admin12345', passwordBaru: 'passwordBaruKu1' }),
        },
        responses: {
          200: success(null, 'Password berhasil diubah', 'Password berhasil diubah'),
          400: { description: 'Validasi gagal atau password lama salah', content: json(ref('Error')) },
          401: R('Unauthorized'),
        },
      },
    },

    // ===== Program =====
    '/api/programs': {
      get: {
        tags: ['Program'],
        summary: 'Daftar program belajar',
        parameters: [
          search('Cari di nama/deskripsi program'),
          { name: 'jenjang', in: 'query', description: 'Filter jenjang, mis. SD, SMP, SMA', schema: { type: 'string' } },
          ...pageParams,
        ],
        responses: { 200: success(list('programs', ref('Program'))) },
      },
      post: {
        tags: ['Program'],
        summary: 'Tambah program 🔒',
        security: secured,
        requestBody: { required: true, content: json(ref('ProgramInput'), EXAMPLE_PROGRAM()) },
        responses: {
          201: success(ref('Program'), 'Program ditambahkan', 'Program berhasil ditambahkan'),
          400: R('ValidationError'),
          401: R('Unauthorized'),
        },
      },
    },
    '/api/programs/{id}': {
      parameters: [idParam('program')],
      get: {
        tags: ['Program'],
        summary: 'Detail program',
        responses: { 200: success(ref('Program')), 404: R('NotFound') },
      },
      put: {
        tags: ['Program'],
        summary: 'Ubah program 🔒',
        description: 'Kirim hanya field yang ingin diubah.',
        security: secured,
        requestBody: { required: true, content: json(ref('ProgramUpdate'), { biaya: 475000 }) },
        responses: {
          200: success(ref('Program'), 'Program diubah', 'Program berhasil diperbarui'),
          400: R('ValidationError'),
          401: R('Unauthorized'),
          404: R('NotFound'),
        },
      },
      delete: {
        tags: ['Program'],
        summary: 'Hapus program 🔒',
        description: 'Relasi agregasi: pendaftar yang memilih program ini tetap ada; `idProgram`-nya menjadi null.',
        security: secured,
        responses: { 200: success(null, 'Program dihapus', 'Program berhasil dihapus'), 401: R('Unauthorized'), 404: R('NotFound') },
      },
    },

    // ===== Achievement =====
    '/api/achievements': {
      get: {
        tags: ['Achievement'],
        summary: 'Daftar prestasi siswa',
        description: 'Diurutkan dari tanggal terbaru.',
        parameters: [
          search('Cari di judul/deskripsi'),
          { name: 'kategori', in: 'query', description: 'Filter kategori, mis. Akademik', schema: { type: 'string' } },
          ...pageParams,
        ],
        responses: { 200: success(list('achievements', ref('Achievement'))) },
      },
      post: {
        tags: ['Achievement'],
        summary: 'Tambah prestasi 🔒',
        description:
          'Field `foto` boleh berupa data URL gambar (png/jpg/webp/gif, maks ±1 MB) atau URL http(s). ' +
          'Jika Supabase Storage dikonfigurasi, data URL otomatis di-upload dan diganti URL publik.',
        security: secured,
        requestBody: { required: true, content: json(ref('AchievementInput'), EXAMPLE_ACHIEVEMENT()) },
        responses: {
          201: success(ref('Achievement'), 'Prestasi ditambahkan', 'Achievement berhasil ditambahkan'),
          400: R('ValidationError'),
          401: R('Unauthorized'),
          413: R('PayloadTooLarge'),
        },
      },
    },
    '/api/achievements/{id}': {
      parameters: [idParam('achievement')],
      get: {
        tags: ['Achievement'],
        summary: 'Detail prestasi',
        responses: { 200: success(ref('Achievement')), 404: R('NotFound') },
      },
      put: {
        tags: ['Achievement'],
        summary: 'Ubah prestasi 🔒',
        description: 'Kirim hanya field yang ingin diubah. Kirim `foto: ""` untuk menghapus foto.',
        security: secured,
        requestBody: { required: true, content: json(ref('AchievementUpdate'), { judulAchievement: 'Juara 1 Olimpiade Matematika' }) },
        responses: {
          200: success(ref('Achievement'), 'Prestasi diubah', 'Achievement berhasil diperbarui'),
          400: R('ValidationError'),
          401: R('Unauthorized'),
          404: R('NotFound'),
          413: R('PayloadTooLarge'),
        },
      },
      delete: {
        tags: ['Achievement'],
        summary: 'Hapus prestasi 🔒',
        description: 'Foto di Supabase Storage ikut dihapus.',
        security: secured,
        responses: { 200: success(null, 'Prestasi dihapus', 'Achievement berhasil dihapus'), 401: R('Unauthorized'), 404: R('NotFound') },
      },
    },

    // ===== Pendaftar =====
    '/api/pendaftar': {
      post: {
        tags: ['Pendaftar'],
        summary: 'Kirim pendaftaran online (publik)',
        description:
          'Status selalu `Baru`. `idProgram` wajib berisi program yang ada. Admin mendapat notifikasi Telegram ' +
          '(jika dikonfigurasi). Field tersembunyi `website` adalah honeypot anti-bot. Dibatasi 20 kiriman per jam per IP.',
        requestBody: { required: true, content: json(ref('PendaftarInput'), EXAMPLE_PENDAFTAR()) },
        responses: {
          201: success(
            {
              type: 'object',
              properties: {
                id: { type: 'integer', example: 1 },
                namaLengkap: { type: 'string', example: 'Dewi Lestari' },
                namaProgram: { type: 'string', example: 'Bimbingan Belajar SMP' },
                status: { type: 'string', example: 'Baru' },
              },
            },
            'Pendaftaran terkirim',
            'Pendaftaran berhasil dikirim',
          ),
          400: R('ValidationError'),
          429: R('TooManyRequests'),
        },
      },
      get: {
        tags: ['Pendaftar'],
        summary: 'Daftar pendaftar 🔒',
        security: secured,
        parameters: [
          search('Cari di nama/asal sekolah/telepon/email'),
          { name: 'jenisKelas', in: 'query', schema: { type: 'string', enum: ['Private', 'Reguler'] } },
          { name: 'idProgram', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['Baru', 'Aktif', 'Selesai'] } },
          ...pageParams,
        ],
        responses: { 200: success(list('pendaftar', ref('Pendaftar'))), 401: R('Unauthorized') },
      },
    },
    '/api/pendaftar/{id}': {
      parameters: [idParam('pendaftar')],
      get: {
        tags: ['Pendaftar'],
        summary: 'Detail pendaftar 🔒',
        security: secured,
        responses: { 200: success(ref('Pendaftar')), 401: R('Unauthorized'), 404: R('NotFound') },
      },
      delete: {
        tags: ['Pendaftar'],
        summary: 'Hapus pendaftar 🔒',
        security: secured,
        responses: { 200: success(null, 'Pendaftar dihapus', 'Data pendaftar berhasil dihapus'), 401: R('Unauthorized'), 404: R('NotFound') },
      },
    },
    '/api/pendaftar/{id}/status': {
      parameters: [idParam('pendaftar')],
      patch: {
        tags: ['Pendaftar'],
        summary: 'Ubah status pendaftar 🔒',
        security: secured,
        requestBody: {
          required: true,
          content: json(
            { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['Baru', 'Aktif', 'Selesai'] } } },
            { status: 'Aktif' },
          ),
        },
        responses: {
          200: success(ref('Pendaftar'), 'Status diperbarui', 'Status pendaftar diubah menjadi Aktif'),
          400: R('ValidationError'),
          401: R('Unauthorized'),
          404: R('NotFound'),
        },
      },
    },

    // ===== Stats =====
    '/api/stats': {
      get: {
        tags: ['Stats'],
        summary: 'Ringkasan angka untuk dashboard admin 🔒',
        security: secured,
        responses: { 200: success(ref('Stats')), 401: R('Unauthorized') },
      },
    },
  },

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Token dari `POST /api/auth/login` (berlaku sesuai JWT_EXPIRES_IN, default 1 hari).',
      },
    },

    responses: {
      ValidationError: {
        description: 'Input tidak valid',
        content: json(ref('Error'), {
          status: 'error',
          message: 'Nama program wajib diisi',
          errors: [{ field: 'namaProgram', message: 'Nama program wajib diisi' }],
        }),
      },
      Unauthorized: {
        description: 'Belum login / token tidak valid atau kedaluwarsa',
        content: json(ref('Error'), { status: 'error', message: 'Silakan login terlebih dahulu' }),
      },
      NotFound: {
        description: 'Data tidak ditemukan',
        content: json(ref('Error'), { status: 'error', message: 'Data tidak ditemukan' }),
      },
      TooManyRequests: {
        description: 'Terlalu banyak permintaan dari IP ini (rate limit)',
        content: json(ref('Error'), { status: 'error', message: 'Terlalu banyak percobaan. Coba lagi nanti.' }),
      },
      PayloadTooLarge: {
        description: 'Body request lebih dari 2 MB',
        content: json(ref('Error'), { status: 'error', message: 'Ukuran data terlalu besar (maks 2 MB)' }),
      },
    },

    schemas: {
      Error: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'error' },
          message: { type: 'string' },
          errors: {
            type: 'array',
            items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } },
          },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 50 },
          totalData: { type: 'integer', example: 4 },
          totalPages: { type: 'integer', example: 1 },
        },
      },
      Health: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['OK', 'ERROR'] },
          message: { type: 'string' },
          database: { type: 'string', enum: ['connected', 'disconnected', 'error'] },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      Timestamps: {
        type: 'object',
        properties: {
          createdAt: { type: 'string', format: 'date-time', readOnly: true, description: 'Kolom created_at' },
        },
      },

      // --- Auth ---
      LoginInput: {
        type: 'object',
        required: ['username', 'password'],
        properties: { username: { type: 'string' }, password: { type: 'string', format: 'password' } },
      },
      ChangePasswordInput: {
        type: 'object',
        required: ['passwordLama', 'passwordBaru'],
        properties: {
          passwordLama: { type: 'string', format: 'password' },
          passwordBaru: { type: 'string', format: 'password', minLength: 8, maxLength: 72 },
        },
      },
      Admin: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'integer', example: 1, description: 'id_admin' },
              username: { type: 'string', example: 'admin' },
              namaLengkap: { type: 'string', example: 'Pemilik Bimbel Wanda' },
            },
          },
          ref('Timestamps'),
        ],
      },

      // --- Program (tabel program_belajar) ---
      ProgramUpdate: {
        type: 'object',
        properties: {
          namaProgram: { type: 'string', maxLength: 120 },
          jenjang: { type: 'string', maxLength: 30, description: 'Jenjang, mis. SD / SMP / SMA' },
          deskripsi: { type: 'string', maxLength: 1000 },
          biaya: { type: 'number', minimum: 0, description: 'Biaya per bulan (rupiah)' },
          jadwal: { type: 'string', maxLength: 120 },
        },
      },
      ProgramInput: {
        allOf: [ref('ProgramUpdate'), { type: 'object', required: ['namaProgram', 'jenjang'] }],
      },
      Program: {
        allOf: [
          { type: 'object', properties: { id: { type: 'integer', example: 1, description: 'id_program' }, idAdmin: { type: 'integer', nullable: true } } },
          ref('ProgramUpdate'),
          ref('Timestamps'),
        ],
        example: { id: 1, idAdmin: 1, ...EXAMPLE_PROGRAM(), createdAt: '2026-01-01T00:00:00.000Z' },
      },

      // --- Achievement (tabel achievement) ---
      AchievementUpdate: {
        type: 'object',
        properties: {
          judulAchievement: { type: 'string', maxLength: 200 },
          deskripsi: { type: 'string', maxLength: 1500 },
          kategori: { type: 'string', maxLength: 50, default: 'Akademik' },
          tanggalRaih: { type: 'string', format: 'date', example: '2026-03-01' },
          foto: { type: 'string', description: 'Data URL gambar (≤ 1 MB) atau URL http(s); string kosong = tanpa foto' },
        },
      },
      AchievementInput: {
        allOf: [ref('AchievementUpdate'), { type: 'object', required: ['judulAchievement'] }],
      },
      Achievement: {
        allOf: [
          { type: 'object', properties: { id: { type: 'integer', example: 1, description: 'id_achievement' }, idAdmin: { type: 'integer', nullable: true } } },
          ref('AchievementUpdate'),
          ref('Timestamps'),
        ],
        example: {
          id: 1,
          idAdmin: 1,
          ...EXAMPLE_ACHIEVEMENT(),
          foto: 'https://xxxx.supabase.co/storage/v1/object/public/achievements/2026/1767225600000-ab12cd34.jpg',
          createdAt: '2026-03-02T00:00:00.000Z',
        },
      },

      // --- Pendaftar (tabel pendaftar) ---
      PendaftarInput: {
        type: 'object',
        required: ['namaLengkap', 'jenisKelamin', 'asalSekolah', 'kelas', 'jenisKelas', 'noTelepon', 'idProgram'],
        properties: {
          namaLengkap: { type: 'string', maxLength: 120 },
          jenisKelamin: { type: 'string', enum: ['Laki-laki', 'Perempuan'] },
          asalSekolah: { type: 'string', maxLength: 120 },
          kelas: { type: 'string', maxLength: 30, example: '8 SMP' },
          jenisKelas: { type: 'string', enum: ['Private', 'Reguler'] },
          noTelepon: { type: 'string', pattern: '^\\+?[0-9\\s-]{9,20}$', description: 'Nomor HP/WhatsApp' },
          email: { type: 'string', format: 'email', maxLength: 120 },
          alamat: { type: 'string', maxLength: 500 },
          idProgram: { type: 'integer', minimum: 1, description: 'Program belajar yang dipilih' },
          website: { type: 'string', description: 'Honeypot — biarkan kosong' },
        },
      },
      Pendaftar: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1, description: 'id_pendaftar' },
          idProgram: { type: 'integer', nullable: true },
          namaProgram: { type: 'string', description: 'Diambil dari program_belajar (JOIN)' },
          jenjang: { type: 'string' },
          namaLengkap: { type: 'string' },
          jenisKelamin: { type: 'string' },
          asalSekolah: { type: 'string' },
          kelas: { type: 'string' },
          jenisKelas: { type: 'string', enum: ['Private', 'Reguler'] },
          noTelepon: { type: 'string' },
          email: { type: 'string' },
          alamat: { type: 'string' },
          status: { type: 'string', enum: ['Baru', 'Aktif', 'Selesai'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      // --- Stats ---
      Stats: {
        type: 'object',
        properties: {
          totalPeserta: { type: 'integer', example: 89, description: 'Jumlah seluruh data pendaftar' },
          pesertaPrivate: { type: 'integer', example: 20 },
          pesertaReguler: { type: 'integer', example: 69 },
          totalProgram: { type: 'integer', example: 4 },
          totalAchievement: { type: 'integer', example: 3 },
          pendaftarTerbaru: { type: 'array', items: ref('Pendaftar'), description: '5 pendaftar terakhir' },
        },
      },
    },
  },
};

// ---------- Contoh data (function declaration agar bisa dipakai di atas) ----------
function EXAMPLE_PROGRAM() {
  return {
    namaProgram: 'Bimbingan Belajar SMP',
    jenjang: 'SMP',
    deskripsi: 'Belajar lebih terarah dengan latihan soal, pendampingan tugas, dan evaluasi rutin.',
    biaya: 450000,
    jadwal: 'Selasa & Kamis, 16.00–17.30 WIB',
  };
}
function EXAMPLE_ACHIEVEMENT() {
  return {
    judulAchievement: 'Juara 2 Olimpiade Matematika Tingkat Kota',
    deskripsi: 'Diraih oleh Rina Putri setelah latihan rutin selama 3 bulan.',
    kategori: 'Akademik',
    tanggalRaih: '2026-03-01',
    foto: 'data:image/png;base64,iVBORw0KGgo=',
  };
}
function EXAMPLE_PENDAFTAR() {
  return {
    namaLengkap: 'Dewi Lestari',
    jenisKelamin: 'Perempuan',
    asalSekolah: 'SMP Negeri 1',
    kelas: '8 SMP',
    jenisKelas: 'Reguler',
    noTelepon: '0812-3456-7890',
    email: 'dewi@example.com',
    alamat: 'Jl. Melati No. 5',
    idProgram: 2,
  };
}
