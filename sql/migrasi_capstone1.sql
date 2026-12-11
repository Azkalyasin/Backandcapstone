-- Migrasi SEKALI JALAN: database lama (admins, programs, achievements, pendaftar, pesan)
-- -> skema rancangan Capstone 1 (admin, program_belajar, pendaftar, achievement).
-- Jalankan di Supabase > SQL Editor SEBELUM backend versi baru di-deploy.
-- Tabel lama TIDAK dihapus, hanya diganti nama menjadi *_lama agar bisa dicek/dikembalikan.
-- Setelah yakin data aman, tabel *_lama boleh dihapus manual (DROP TABLE ... ).

BEGIN;

ALTER TABLE pendaftar    RENAME TO pendaftar_lama;
ALTER TABLE admins       RENAME TO admins_lama;
ALTER TABLE programs     RENAME TO programs_lama;
ALTER TABLE achievements RENAME TO achievements_lama;
ALTER TABLE pesan        RENAME TO pesan_lama;
-- Nama indeks lama ikut dipakai skema baru; ganti namanya juga.
ALTER INDEX IF EXISTS idx_pendaftar_created RENAME TO idx_pendaftar_lama_created;
ALTER INDEX IF EXISTS idx_pendaftar_status  RENAME TO idx_pendaftar_lama_status;

CREATE TABLE admin (
  id_admin      SERIAL PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password      VARCHAR(100) NOT NULL,
  nama_lengkap  VARCHAR(100) NOT NULL DEFAULT 'Administrator',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE TABLE program_belajar (
  id_program    SERIAL PRIMARY KEY,
  id_admin      INTEGER REFERENCES admin(id_admin) ON DELETE SET NULL,
  nama_program  VARCHAR(120)  NOT NULL,
  deskripsi     TEXT          NOT NULL DEFAULT '',
  jenjang       VARCHAR(30)   NOT NULL,
  biaya         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (biaya >= 0),
  jadwal        VARCHAR(120)  NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE TABLE pendaftar (
  id_pendaftar  SERIAL PRIMARY KEY,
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
CREATE TABLE achievement (
  id_achievement    SERIAL PRIMARY KEY,
  id_admin          INTEGER REFERENCES admin(id_admin) ON DELETE SET NULL,
  judul_achievement VARCHAR(200) NOT NULL,
  deskripsi         TEXT         NOT NULL DEFAULT '',
  kategori          VARCHAR(50)  NOT NULL DEFAULT 'Akademik',
  tanggal_raih      DATE,
  foto              TEXT         NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_pendaftar_program ON pendaftar (id_program);
CREATE INDEX idx_pendaftar_created ON pendaftar (created_at);

INSERT INTO admin (id_admin, username, password, nama_lengkap, created_at)
  SELECT id, username, password, name, created_at FROM admins_lama;

INSERT INTO program_belajar (id_program, id_admin, nama_program, deskripsi, jenjang, biaya, jadwal, created_at)
  SELECT id, (SELECT MIN(id_admin) FROM admin), nama, deskripsi, tingkat, biaya, jadwal, created_at FROM programs_lama;

INSERT INTO achievement (id_achievement, id_admin, judul_achievement, deskripsi, kategori, tanggal_raih, foto, created_at)
  SELECT id, (SELECT MIN(id_admin) FROM admin), judul,
         -- Kolom nama_siswa tidak ada di ERD Capstone 1: simpan di awal deskripsi.
         CASE WHEN nama_siswa <> '' THEN 'Diraih oleh ' || nama_siswa || '. ' || deskripsi ELSE deskripsi END,
         kategori, COALESCE(tanggal, make_date(tahun, 1, 1)), foto, created_at
  FROM achievements_lama;

INSERT INTO pendaftar (id_pendaftar, id_program, nama_lengkap, jenis_kelamin, asal_sekolah, kelas, jenis_kelas,
                       no_telepon, email, alamat, status, created_at)
  SELECT id, program_id, nama,
         CASE WHEN jenis_kelamin IN ('Laki-laki', 'Perempuan') THEN jenis_kelamin ELSE '' END,
         '', jenjang,
         CASE WHEN program ILIKE '%privat%' OR program ILIKE '%private%' THEN 'Private' ELSE 'Reguler' END,
         telepon, email, alamat,
         CASE status WHEN 'Dihubungi' THEN 'Aktif' WHEN 'Selesai' THEN 'Selesai' ELSE 'Baru' END,
         created_at
  FROM pendaftar_lama;

-- Lanjutkan nomor urut SERIAL setelah id yang disalin.
SELECT setval(pg_get_serial_sequence('admin', 'id_admin'), COALESCE(MAX(id_admin), 1), MAX(id_admin) IS NOT NULL) FROM admin;
SELECT setval(pg_get_serial_sequence('program_belajar', 'id_program'), COALESCE(MAX(id_program), 1), MAX(id_program) IS NOT NULL) FROM program_belajar;
SELECT setval(pg_get_serial_sequence('achievement', 'id_achievement'), COALESCE(MAX(id_achievement), 1), MAX(id_achievement) IS NOT NULL) FROM achievement;
SELECT setval(pg_get_serial_sequence('pendaftar', 'id_pendaftar'), COALESCE(MAX(id_pendaftar), 1), MAX(id_pendaftar) IS NOT NULL) FROM pendaftar;

ALTER TABLE admin           ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_belajar ENABLE ROW LEVEL SECURITY;
ALTER TABLE pendaftar       ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievement     ENABLE ROW LEVEL SECURITY;

COMMIT;
