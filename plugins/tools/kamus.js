// Migrated from plugins-foreign/rara-rewrite/rara-otherA-kamus.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-kamus.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-kamus.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/campus.js): kamus istilah akademik kampus
// — cari arti istilah perkuliahan. Entri glosarium di bawah ditulis ulang dengan
// kata-kata sendiri (istilah + definisi faktual umum, bukan disalin).
const GLOSSARY = {
  sks: 'Satuan Kredit Semester — satuan beban studi. 1 SKS setara kurang-lebih 50 menit kuliah + 60 menit tugas mandiri per minggu.',
  ipk: 'Indeks Prestasi Kumulatif — rata-rata nilai seluruh mata kuliah sejak semester 1 sampai semester berjalan. Skala 0–4,0.',
  ips: 'Indeks Prestasi Semester — rata-rata nilai dalam satu semester saja. Berbeda dari IPK yang kumulatif.',
  krs: 'Kartu Rencana Studi — daftar mata kuliah yang diambil mahasiswa pada semester berjalan, diisi tiap awal semester.',
  khs: 'Kartu Hasil Studi — slip nilai resmi per semester berisi nilai semua mata kuliah pada semester itu.',
  transkrip: 'Transkrip Nilai — dokumen resmi berisi seluruh nilai dari semua semester, dipakai untuk melamar kerja / lanjut studi.',
  yudisium: 'Rapat dewan dosen untuk menetapkan kelulusan mahasiswa berdasarkan IPK dan kelengkapan akademik.',
  wisuda: 'Upacara resmi penyerahan ijazah kepada lulusan setelah dinyatakan lulus dalam yudisium.',
  predikat: 'Predikat kelulusan berdasarkan IPK: Cumlaude (3,51–4,00), Sangat Memuaskan (3,01–3,50), Memuaskan (2,76–3,00), Cukup (2,00–2,75).',
  cumlaude: 'Predikat kelulusan dengan IPK ≥ 3,51 (beberapa kampus ≥ 3,5). Biasanya ada syarat tambahan: lulus tepat waktu dan nilai skripsi minimal.',
  uts: 'Ujian Tengah Semester — evaluasi di pertengahan semester, biasanya sekitar minggu ke-7/8.',
  uas: 'Ujian Akhir Semester — evaluasi di akhir semester, biasanya minggu ke-14/16.',
  quiz: 'Kuis — evaluasi singkat untuk menguji pemahaman materi, biasanya berbobot kecil.',
  tugas: 'Penugasan dari dosen, bisa individu maupun kelompok, dan berbobot nilai.',
  makalah: 'Karya tulis ilmiah tentang suatu topik, dengan struktur umum pendahuluan, pembahasan, dan penutup.',
  essay: 'Esai — tulisan dengan gaya argumentatif atau naratif tentang topik tertentu.',
  proposal: 'Dokumen usulan penelitian: latar belakang, rumusan masalah, tujuan, metode, dan rencana kerja.',
  skripsi: 'Karya tulis ilmiah wajib untuk lulus S1, berdasarkan hasil penelitian mandiri di bawah bimbingan dosen.',
  thesis: 'Tesis — karya tulis untuk lulus S2 (magister), lebih mendalam dari skripsi dan memberi kontribusi orisinal.',
  disertasi: 'Disertasi — karya tulis untuk lulus S3 (doktoral), dituntut menemukan teori atau konsep baru.',
  jurnal: 'Publikasi ilmiah yang sudah melewati peer review, berisi artikel hasil penelitian. Terindeks SINTA, Scopus, dan lain-lain.',
  plagiarisme: 'Menyalin karya orang lain tanpa menyebut sumber. Umumnya dicek dengan perangkat seperti Turnitin.',
  turnitin: 'Perangkat lunak pengecek kemiripan/plagiarisme. Ambang umum yang dipakai kampus < 20–25%.',
  sitasi: 'Penyebutan sumber referensi di dalam karya tulis. Format umum: APA, MLA, IEEE.',
  referensi: 'Daftar sumber yang dirujuk dalam karya ilmiah, diletakkan di akhir dokumen.',
  abstrak: 'Abstrak — ringkasan singkat penelitian (200–300 kata): tujuan, metode, hasil, dan kesimpulan.',
  metodologi: 'Bagian penelitian yang menjelaskan cara atau metode yang dipakai untuk memperoleh data.',
  kualitatif: 'Metode penelitian yang menghasilkan data deskriptif (teks, observasi, wawancara), bukan angka.',
  kuantitatif: 'Metode penelitian yang menghasilkan data angka/statistik, memakai kuesioner atau eksperimen.',
  hipotesis: 'Dugaan sementara tentang hubungan antar variabel yang akan diuji kebenarannya lewat penelitian.',
  populasi: 'Keseluruhan subjek penelitian. Sampel adalah bagian dari populasi yang benar-benar diteliti.',
  kuesioner: 'Daftar pertanyaan tertulis untuk mengumpulkan data dari responden.',
  observasi: 'Pengamatan langsung terhadap objek penelitian di lapangan.',
  wawancara: 'Pengumpulan data lewat tanya jawab dengan informan atau responden.',
  praktikum: 'Pembelajaran praktik di laboratorium atau lapangan yang melengkapi teori di kelas.',
  magang: 'Kerja praktik di perusahaan atau instansi untuk mendapat pengalaman langsung dunia kerja.',
  kp: 'Kerja Praktik — sama dengan magang, mata kuliah wajib di banyak kampus.',
  absensi: 'Pencatatan kehadiran. Minimum kehadiran biasanya 75% dari total pertemuan.',
  cuti: 'Izin tidak kuliah selama 1–2 semester. Umumnya tidak boleh lebih dari 2 semester berturut-turut.',
  dosen: 'Tenaga pendidik di perguruan tinggi yang mengajar, membimbing, dan meneliti.',
  rektor: 'Pimpinan tertinggi universitas.',
  dekan: 'Pimpinan fakultas di bawah rektor.',
  kaprodi: 'Ketua Program Studi — pimpinan jurusan/program studi.',
  semester: 'Satu periode perkuliahan, umumnya 6 bulan (semester ganjil: Sep–Jan, genap: Feb–Jun).',
  beasiswa: 'Bantuan biaya pendidikan, bisa dari pemerintah, kampus, atau swasta; ada yang berprestasi dan ada yang berdasarkan kebutuhan.',
  ukt: 'Uang Kuliah Tunggal — biaya kuliah per semester yang besarnya disesuaikan dengan kemampuan ekonomi mahasiswa.',
  spp: 'Sumbangan Pembinaan Pendidikan — biaya pendidikan per semester (istilah lama yang masih dipakai di beberapa kampus).',
  sinta: 'Science and Technology Index — indeks jurnal nasional Indonesia, level S1–S6.',
  scopus: 'Basis data jurnal internasional bereputasi, dengan peringkat kuartil Q1–Q4.',
  doi: 'Digital Object Identifier — ID unik permanen untuk dokumen digital seperti artikel jurnal.',
  isbn: 'International Standard Book Number — ID unik untuk buku.',
  issn: 'International Standard Serial Number — ID unik untuk publikasi berkala seperti jurnal.'
}
const COMMANDS = ['kampuskampus', 'kamus']

const config = {
  name: 'kampuskampus',
  alias: ['kamus', 'kamp'],
  category: 'education',
  description: 'Kamus istilah akademik kampus',
  usage: 'kamus <istilah> | kamus list'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const arg = String(ctx.text ?? '').trim().toLowerCase()
  if (!arg || arg === 'list' || arg === 'daftar') {
    const keys = Object.keys(GLOSSARY).sort()
    await m.reply(
      `📚 *KAMUS KAMPUS* — ${keys.length} istilah\n\n` +
      keys.join(', ') +
      `\n\nCara: ${p}kamus <istilah>\nContoh: ${p}kamus sks`
    )
    return
  }
  const key = arg.split(/\s+/)[0]
  const hit = GLOSSARY[key]
  if (hit) {
    await m.reply(`📚 *${key.toUpperCase()}*\n\n${hit}`)
    return
  }
  const near = Object.keys(GLOSSARY).filter((k) => k.includes(key) || key.includes(k)).slice(0, 5)
  await m.reply(
    `❌ Istilah "${key}" tidak ditemukan.` +
    (near.length ? `\n\nMungkin maksudmu: ${near.join(', ')}` : `\n\nKetik ${p}kamus list untuk semua istilah.`)
  )
}

handler.command = [...COMMANDS, "kamp"]
handler.help = ['kamus <istilah>', 'kamus list']
handler.tags = ['education']

module.exports = handler