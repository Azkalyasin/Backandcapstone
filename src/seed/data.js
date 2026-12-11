// Data contoh awal (diisi otomatis jika tabel masih kosong; matikan dengan SEED_SAMPLE_DATA=false).

exports.programs = [
  {
    namaProgram: 'Bimbingan Belajar SD',
    deskripsi: 'Pendampingan belajar yang menyenangkan untuk memperkuat dasar membaca, menulis, berhitung, dan mata pelajaran sekolah.',
    jenjang: 'SD',
    jadwal: 'Senin & Rabu, 15.00–16.30 WIB',
    biaya: 350000,
  },
  {
    namaProgram: 'Bimbingan Belajar SMP',
    deskripsi: 'Belajar lebih terarah dengan latihan soal, pendampingan tugas sekolah, dan evaluasi rutin.',
    jenjang: 'SMP',
    jadwal: 'Selasa & Kamis, 16.00–17.30 WIB',
    biaya: 450000,
  },
  {
    namaProgram: 'Bimbingan Belajar SMA',
    deskripsi: 'Penguatan konsep mata pelajaran inti SMA disertai latihan soal ujian sekolah.',
    jenjang: 'SMA',
    jadwal: 'Senin & Rabu, 19.00–20.30 WIB',
    biaya: 550000,
  },
  {
    namaProgram: 'Persiapan UTBK',
    deskripsi: 'Strategi belajar dan pembahasan soal intensif untuk persiapan masuk perguruan tinggi.',
    jenjang: 'SMA',
    jadwal: 'Sabtu, 09.00–12.00 WIB',
    biaya: 650000,
  },
];

exports.achievements = [
  {
    judulAchievement: 'Juara Olimpiade Matematika Tingkat Kota',
    deskripsi: 'Diraih oleh Ahmad Fauzi. Ketekunan belajar dan latihan rutin membuahkan prestasi di kompetisi matematika tingkat kota.',
    kategori: 'Akademik',
    tanggalRaih: '2025-08-12',
  },
  {
    judulAchievement: 'Lolos Seleksi Perguruan Tinggi Negeri',
    deskripsi: 'Diraih oleh Siti Nurhaliza setelah mengikuti program persiapan UTBK di Bimbel Wanda.',
    kategori: 'Akademik',
    tanggalRaih: '2025-06-20',
  },
  {
    judulAchievement: 'Juara Lomba Pidato Bahasa Inggris',
    deskripsi: 'Diraih oleh Budi Santoso. Kepercayaan diri dan kemampuan berbahasa berkembang lewat latihan yang konsisten.',
    kategori: 'Non-Akademik',
    tanggalRaih: '2024-11-05',
  },
];
