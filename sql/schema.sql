-- Skema database Bimbel Wanda (PostgreSQL / Supabase) sesuai rancangan ERD Capstone 1:
--   admin 1..N program_belajar, admin 1..N achievement, program_belajar 1..N pendaftar.
-- Dijalankan otomatis oleh server saat start (aman diulang karena memakai IF NOT EXISTS).
-- Bisa juga ditempel manual di Supabase > SQL Editor.
-- Database lama (tabel admins/programs/achievements/pesan)? Jalankan dulu sql/migrasi_capstone1.sql.

CREATE TABLE IF NOT EXISTS admin (
  id_admin      SERIAL PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password      VARCHAR(100) NOT NULL,
  nama_lengkap  VARCHAR(100) NOT NULL DEFAULT 'Administrator',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS program_belajar (
  id_program    SERIAL PRIMARY KEY,
  id_admin      INTEGER REFERENCES admin(id_admin) ON DELETE SET NULL,
  nama_program  VARCHAR(120)  NOT NULL,
  deskripsi     TEXT          NOT NULL DEFAULT '',
  jenjang       VARCHAR(30)   NOT NULL,
  biaya         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (biaya >= 0),
  jadwal        VARCHAR(120)  NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pendaftar (
  id_pendaftar  SERIAL PRIMARY KEY,
  -- Agregasi: data pendaftar tetap ada walaupun programnya dihapus.
  id_program    INTEGER REFERENCES program_belajar(id_program) ON DELETE SET NULL,
  nama_lengkap  VARCHAR(120) NOT NULL,
  jenis_kelamin VARCHAR(20)  NOT NULL DEFAULT '' CHECK (jenis_kelamin IN ('Laki-laki', 'Perempuan', '')),
  asal_sekolah  VARCHAR(120) NOT NULL DEFAULT '',
  kelas         VARCHAR(30)  NOT NULL DEFAULT '',
  jenis_kelas   VARCHAR(10)  NOT NULL DEFAULT 'Reguler' CHECK (jenis_kelas IN ('Private', 'Reguler')),
  no_telepon    VARCHAR(30)  NOT NULL,
  email         VARCHAR(120) NOT NULL DEFAULT '',
  alamat        TEXT         NOT NULL DEFAULT '',
  status        VARCHAR(20)  NOT NULL DEFAULT 'Baru' CHECK (status IN ('Baru', 'Aktif', 'Selesai')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS achievement (
  id_achievement    SERIAL PRIMARY KEY,
  id_admin          INTEGER REFERENCES admin(id_admin) ON DELETE SET NULL,
  judul_achievement VARCHAR(200) NOT NULL,
  deskripsi         TEXT         NOT NULL DEFAULT '',
  kategori          VARCHAR(50)  NOT NULL DEFAULT 'Akademik',
  tanggal_raih      DATE,
  -- URL foto di Supabase Storage (atau data URL jika Storage belum dikonfigurasi)
  foto              TEXT         NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pendaftar_program ON pendaftar (id_program);
CREATE INDEX IF NOT EXISTS idx_pendaftar_created ON pendaftar (created_at);

-- Supabase mengaktifkan API publik (PostgREST) untuk schema "public".
-- Karena semua akses lewat backend Express, aktifkan RLS tanpa policy
-- agar tabel tidak bisa dibaca/diubah langsung lewat anon key.
ALTER TABLE admin           ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_belajar ENABLE ROW LEVEL SECURITY;
ALTER TABLE pendaftar       ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievement     ENABLE ROW LEVEL SECURITY;
