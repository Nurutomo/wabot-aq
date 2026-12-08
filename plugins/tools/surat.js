// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-surat.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-surat.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-surat.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/surat.js): .surat/.surattool <jenis>
// <detail> — buat surat resmi Indonesia (dinas, lamaran kerja, keterangan,
// tugas, undangan, izin): nomor, tanggal, perihal, tujuan, isi, penutup,
// pengirim; preview teks + PDF. Referensi memakai AI (IkyyXD) yang saat
// dicek mengembalikan result kosong — rewrite memakai template terstruktur
// yang diisi detail user, PDF via pdfkit. Template ditulis ulang.
const PDFDocument = require('pdfkit')

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function todayId() {
  const d = new Date()
  return `${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`
}

function buildLetter(jenis, detail) {
  const jenisLabel = jenis.charAt(0).toUpperCase() + jenis.slice(1)
  const no = `001/${jenisLabel.slice(0, 3).toUpperCase()}/${new Date().getMonth() + 1}/${new Date().getFullYear()}`
  const lines = [
    `SURAT ${jenisLabel.toUpperCase()}`,
    '',
    `Nomor: ${no}`,
    `Tanggal: ${todayId()}`,
    `Perihal: ${jenisLabel}`,
    '',
    'Kepada Yth.',
    '[Nama penerima / instansi tujuan]',
    'di tempat',
    '',
    'Dengan hormat,',
    '',
    detail,
    '',
    'Demikian surat ini dibuat dengan sebenarnya. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',
    '',
    'Hormat kami,',
    '',
    '',
    '[Nama pengirim]',
    '[Jabatan]'
  ]
  return { title: `Surat ${jenisLabel}`, lines }
}

function letterToPdf(title, lines) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 50, bottom: 50, left: 60, right: 60 } })
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.font('Times-Roman')
    doc.fontSize(15).font('Times-Bold').text(title.toUpperCase(), { align: 'center' })
    doc.moveDown(0.5)
    doc.fontSize(12).font('Times-Roman')
    for (const line of lines.slice(1)) doc.text(line || ' ', { align: line.startsWith('Hormat kami') || line.startsWith('[Nama pengirim]') || line.startsWith('[Jabatan]') ? 'right' : 'left' })
    doc.end()
  })
}

const config = {
  name: 'surat',
  alias: ['surattool', 'sur'],
  category: 'tools',
  description: 'Buat surat resmi Indonesia (PDF)',
  usage: '.surat <jenis> <detail>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!raw) {
    return m.reply(`✉️ *Surat Resmi*\n\nBuat surat resmi + PDF.\n\nJenis: dinas, lamaran kerja, keterangan, tugas, undangan, izin\n\nContoh: ${p}surat lamaran Saya Budi, melamar posisi desainer di PT Maju Jaya, lulusan DKV 2024\nContoh: ${p}surat izin Mohon izin tidak masuk kerja tanggal 5 Desember karena sakit\n\nDraft memakai template terstruktur. Periksa lagi sebelum dipakai.`)
  }
  const words = raw.split(/\s+/)
  const jenis = words[0] || 'resmi'
  const detail = words.slice(1).join(' ') || raw
  try {
    const { title, lines } = buildLetter(jenis, detail)
    const preview = [`✉️ *${title} — Preview*`, '', ...lines.slice(1, 14)].join('\n')
    await m.reply(preview + '\n\n📄 PDF lengkap sedang dibuat...')
    const pdf = await letterToPdf(title, lines)
    await sock.sendMessage(m.chat, {
      document: pdf, mimetype: 'application/pdf',
      fileName: `surat_${jenis.replace(/[^A-Za-z0-9]/g, '_')}_${Date.now()}.pdf`,
      caption: `✉️ *${title}*\n\nDraft surat (template). Lengkapi [bagian dalam kurung] sebelum dipakai.`
    }, { quoted: m })
  } catch (e) {
    await m.reply(`✉️ *Surat*\n\n❌ Gagal generate surat: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['surat', 'surattool', 'sur']
handler.help = ['surat <jenis> <detail>']
handler.tags = ['tools']

module.exports = handler