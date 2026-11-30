// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-kop.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-kop.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-kop.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/letterhead.js): .kop instansi=...
// alamat=... telepon=... email=... website=... (reply PDF) — tambah kop
// surat (nama instansi besar di tengah + alamat + kontak + garis ganda)
// ke setiap halaman PDF. PENYIMPANGAN YANG DILAPORKAN: bot tidak punya
// pdf-lib untuk mengedit PDF yang sudah ada (tidak terinstal, dan instalasi
// paket baru di luar tugas ini), jadi rewrite ini adalah GENERATOR surat
// berkop baru: .kop instansi=... alamat=... [isi=...] menghasilkan PDF A4
// berisi kop di tiap halaman + isi surat. Mode "tempel ke PDF lama" tidak
// bisa ditulis ulang tanpa pustaka PDF editor.
const PDFDocument = require('pdfkit')

function parseKopArgs(text) {
  const out = {}
  const keys = ['instansi', 'alamat', 'telepon', 'email', 'website', 'isi']
  for (const key of keys) {
    const re = new RegExp(key + '\\s*[:=]\\s*([^|]+?)(?=\\s+(?:instansi|alamat|telepon|email|website|isi)\\s*[:=]|$)', 'i')
    const m = text.match(re)
    if (m) out[key] = m[1].trim()
  }
  return out
}

function buildKopPdf(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margins: { top: 45, bottom: 50, left: 55, right: 55 } })
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    const drawHeader = () => {
      const pageW = doc.page.width
      const margin = 55
      doc.font('Times-Bold').fontSize(15)
      doc.text((data.instansi || '[NAMA INSTANSI]').toUpperCase(), margin, doc.y, { width: pageW - margin * 2, align: 'center' })
      doc.font('Times-Roman').fontSize(10)
      doc.text(data.alamat || '[ALAMAT]', { align: 'center' })
      const contact = [data.telepon, data.email, data.website].filter(Boolean).join(' | ')
      if (contact) doc.text(contact, { align: 'center' })
      const y = doc.y + 6
      doc.moveTo(margin, y).lineTo(pageW - margin, y).lineWidth(2).stroke()
      doc.moveTo(margin, y + 3).lineTo(pageW - margin, y + 3).lineWidth(0.5).stroke()
      doc.y = y + 14
    }
    doc.on('pageAdded', drawHeader)
    drawHeader()
    doc.font('Times-Roman').fontSize(12)
    const body = data.isi || '[Isi surat — tambahkan parameter isi=...]'
    doc.text(body, { align: 'justify', lineGap: 4 })
    doc.moveDown(2)
    doc.text('Hormat kami,', { align: 'right' })
    doc.moveDown(2)
    doc.text('[Nama]', { align: 'right' })
    doc.text('[Jabatan]', { align: 'right' })
    doc.end()
  })
}

const config = {
  name: 'kop',
  alias: [],
  category: 'tools',
  description: 'Buat surat berkop instansi (PDF)',
  usage: '.kop instansi=... alamat=... [isi=...]'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!raw) {
    return m.reply(`📄 *Kop Surat*\n\nBuat PDF surat berkop instansi (kop di tiap halaman).\n\nFormat:\n${p}kop instansi=PT Maju Jaya alamat=Jl. Merdeka 1 Jakarta telepon=021123456 email=info@ptmaju.com isi=Dengan hormat, ...\n\nParameter:\n  instansi= (wajib) alamat= telepon= email= website= isi=\n\nCatatan: mode tempel-kop ke PDF lama belum tersedia (butuh pdf-lib).`)
  }
  const data = parseKopArgs(raw)
  if (!data.instansi) {
    return m.reply(`❌ Minimal isi instansi=\n\nContoh: ${p}kop instansi=PT Maju Jaya alamat=Jl. Merdeka 1 Jakarta`)
  }
  try {
    const pdf = await buildKopPdf(data)
    await sock.sendMessage(m.chat, {
      document: pdf, mimetype: 'application/pdf',
      fileName: `kop_${data.instansi.replace(/[^A-Za-z0-9]/g, '_').slice(0, 30)}_${Date.now()}.pdf`,
      caption: `📄 *Kop Surat: ${data.instansi}*\n\nSurat berkop dibuat (PDF). Lengkapi [bagian dalam kurung] bila perlu.`
    }, { quoted: m })
  } catch (e) {
    await m.reply(`📄 *Kop Surat*\n\n❌ Gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['kop']
handler.help = ['kop instansi=... alamat=...']
handler.tags = ['tools']

module.exports = handler