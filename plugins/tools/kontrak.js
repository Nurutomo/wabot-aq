// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-kontrak.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-kontrak.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-kontrak.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/contract.js): .kontrak/.kontraktool
// <jenis> <detail pihak & ketentuan> — buat draft kontrak/perjanjian
// resmi Indonesia (judul, preambul, pihak pertama/kedua, pasal-pasal,
// tempat-tanggal, tanda tangan), tampilkan preview teks + kirim PDF.
// Referensi memakai AI (IkyyXD) untuk menyusun draf; endpoint AI itu saat
// dicek mengembalikan result kosong, jadi rewrite memakai template
// terstruktur yang diisi detail user (deterministik, selalu bisa dipakai)
// dan PDF dibuat dengan pdfkit (terinstal di bot). Template pasal ditulis
// ulang dengan bahasa hukum standar.
const PDFDocument = require('pdfkit')

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function todayId() {
  const d = new Date()
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`
}

function buildContract(jenis, detail) {
  const title = `KONTRAK ${jenis.toUpperCase() || 'PERJANJIAN'}`
  const tgl = todayId()
  const sections = [
    { head: title, body: [] },
    {
      head: 'PREAMBUL',
      body: [
        `Pada hari ini, ${tgl}, kami yang bertanda tangan di bawah ini:`,
        '',
        'PIHAK PERTAMA: [Nama, jabatan, alamat — isi sesuai detail di bawah]',
        'PIHAK KEDUA: [Nama, jabatan, alamat — isi sesuai detail di bawah]',
        '',
        `Detail yang diberikan: ${detail}`,
        '',
        'Kedua belah pihak sepakat mengikatkan diri dalam perjanjian ini dengan ketentuan sebagai berikut:'
      ]
    },
    { head: 'Pasal 1 — Ruang Lingkup', body: ['Perjanjian ini mengatur hak dan kewajiban para pihak sebagaimana diuraikan dalam detail perjanjian.'] },
    { head: 'Pasal 2 — Hak dan Kewajiban', body: ['(1) PIHAK PERTAMA wajib melaksanakan kewajibannya sesuai kesepakatan.', '(2) PIHAK KEDUA wajib memenuhi kewajibannya, termasuk pembayaran/kompensasi bila ada, sesuai jadwal yang disepakati.'] },
    { head: 'Pasal 3 — Jangka Waktu', body: ['Perjanjian ini berlaku sejak ditandatangani sampai seluruh kewajiban para pihak terpenuhi, kecuali diakhiri lebih awal sesuai Pasal 6.'] },
    { head: 'Pasal 4 — Pembayaran/Kompensasi', body: ['Segala pembayaran/kompensasi dilakukan sesuai nilai dan jadwal yang disepakati para pihak. Keterlambatan dapat dikenakan denda sesuai kesepakatan.'] },
    { head: 'Pasal 5 — Kerahasiaan', body: ['Para pihak wajib menjaga kerahasiaan seluruh informasi yang diperoleh selama pelaksanaan perjanjian ini.'] },
    { head: 'Pasal 6 — Force Majeure', body: ['Para pihak dibebaskan dari kewajiban bila terjadi keadaan memaksa (force majeure) di luar kendali yang wajar, dan wajib memberitahukan pihak lain secara tertulis.'] },
    { head: 'Pasal 7 — Penyelesaian Sengketa', body: ['Segala sengketa diselesaikan terlebih dahulu secara musyawarah. Bila tidak tercapai, sengketa diselesaikan melalui pengadilan yang berwenang di Indonesia.'] },
    { head: 'Pasal 8 — Penutup', body: ['Perjanjian ini dibuat dalam rangkap 2 (dua) yang sama bunyinya dan mempunyai kekuatan hukum yang sama, masing-masing dipegang para pihak.'] },
    {
      head: 'TEMPAT DAN TANGGAL',
      body: [`Dibuat di [Kota], pada ${tgl}.`, '', 'PIHAK PERTAMA\t\t\tPIHAK KEDUA', '', '( tanda tangan )\t\t\t( tanda tangan )', '', '[Nama]\t\t\t\t[Nama]', '[Jabatan]\t\t\t\t[Jabatan]']
    }
  ]
  return { title, sections }
}

function contractToPdf(doc, filename) {
  return new Promise((resolve, reject) => {
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.font('Helvetica')
    for (const sec of doc.sections) {
      if (sec.head.startsWith('KONTRAK')) {
        doc.fontSize(16).font('Helvetica-Bold').text(sec.head, { align: 'center' })
        doc.moveDown(0.5)
        doc.fontSize(11).font('Helvetica')
        continue
      }
      doc.fontSize(12).font('Helvetica-Bold').text(sec.head)
      doc.fontSize(11).font('Helvetica')
      for (const line of sec.body) doc.text(line || ' ')
      doc.moveDown(0.5)
    }
    doc.end()
  })
}

async function makeContractPdf(jenis, detail) {
  const { title, sections } = buildContract(jenis, detail)
  const doc = new PDFDocument({ size: 'A4', margins: { top: 50, bottom: 50, left: 50, right: 50 } })
  doc.sections = sections
  doc.title = title
  return contractToPdf(doc)
}

const config = {
  name: 'kontrak',
  alias: ['kontraktool', 'kont', 'knt'],
  category: 'tools',
  description: 'Buat draft kontrak/perjanjian (PDF)',
  usage: '.kontrak <jenis> <detail pihak & ketentuan>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!raw) {
    return m.reply(`📜 *Kontrak*\n\nBuat draft kontrak/perjanjian resmi Indonesia + PDF.\n\nContoh: ${p}kontrak kerja Budi sebagai desainer, gaji 5 juta/bulan, durasi 1 tahun\nContoh: ${p}kontrak sewa Ruko di Jl. Merdeka No. 10, 12 juta/tahun\n\nDraft memakai template terstruktur (bukan nasihat hukum). Periksa lagi sebelum ditandatangani.`)
  }
  const words = raw.split(/\s+/)
  const jenis = words[0] || 'perjanjian'
  const detail = words.slice(1).join(' ') || raw
  try {
    const { title, sections } = buildContract(jenis, detail)
    const preview = [
      `📜 *${title} — Preview*`, '',
      `Pada hari ini, ${todayId()}, kami yang bertanda tangan di bawah ini:`,
      '',
      'PIHAK PERTAMA: [Nama, jabatan, alamat]',
      'PIHAK KEDUA: [Nama, jabatan, alamat]',
      '',
      `Detail: ${detail.slice(0, 300)}`,
      '',
      'Pasal 1 — Ruang Lingkup',
      'Pasal 2 — Hak dan Kewajiban',
      'Pasal 3 — Jangka Waktu',
      'Pasal 4 — Pembayaran/Kompensasi',
      'Pasal 5 — Kerahasiaan',
      'Pasal 6 — Force Majeure',
      'Pasal 7 — Penyelesaian Sengketa',
      'Pasal 8 — Penutup',
      '',
      '📄 PDF lengkap sedang dibuat...'
    ].join('\n')
    await m.reply(preview)
    const pdf = await makeContractPdf(jenis, detail)
    await sock.sendMessage(m.chat, {
      document: pdf, mimetype: 'application/pdf',
      fileName: `kontrak_${jenis.replace(/[^A-Za-z0-9]/g, '_')}_${Date.now()}.pdf`,
      caption: `📜 *${title}*\n\nDraft kontrak (template). Periksa dan lengkapi [bagian dalam kurung] sebelum dipakai.`
    }, { quoted: m })
  } catch (e) {
    await m.reply(`📜 *Kontrak*\n\n❌ Gagal generate kontrak: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['kontrak', 'kontraktool', 'knt', 'kont']
handler.help = ['kontrak <jenis> <detail>']
handler.tags = ['tools']

module.exports = handler