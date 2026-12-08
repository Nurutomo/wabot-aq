// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-pdftoimg.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-pdftoimg.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-pdftoimg.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/pdftoimg.js): reply dokumen PDF, tiap halaman
// dirender jadi PNG dan dikirim sebagai gambar. Implementasi ini ditulis dari nol:
// render memakai Ghostscript (gs) yang sudah terpasang di VPS — tanpa lib PDF
// tambahan. Alias 'pdftoimg' DIHAPUS (bentrok dengan plugin yang sudah termuat).
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')

const MAX_PAGES = 10
const config = {
  name: 'pdfkegambar',
  alias: ['pdfimage', 'pdffoto', 'pdfpng', 'pdfk', 'pdfi', 'pdff'],
  category: 'tools',
  description: 'PDF ke gambar — reply dokumen PDF, halaman dirender PNG (Ghostscript)',
  usage: '.pdfkegambar [jumlah halaman|all] (reply PDF)'
}

function runGs(args, timeout = 60000) {
  return new Promise((resolve, reject) => {
    execFile('gs', args, { timeout }, (err, stdout, stderr) => {
      if (err) reject(new Error('Ghostscript gagal: ' + String(stderr || err.message).slice(0, 150)))
      else resolve(stdout)
    })
  })
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const q = m.quoted
  try {
    const isPdf = q && (q.mimetype === 'application/pdf' || String(q.fileName || q.filename || '').toLowerCase().endsWith('.pdf') || (q.buffer && Buffer.isBuffer(q.buffer) && q.buffer.subarray(0, 5).toString() === '%PDF-'))
    if (!q || !isPdf) {
      await m.reply('Reply dokumen PDF-nya dulu, terus ketik:\n.pdfkegambar [jumlah|all]\nContoh: .pdfkegambar 3 (reply PDF)')
      return
    }
    const pagesArg = (arg.split(/\s+/)[0] || '3').toLowerCase()
    const wantAll = pagesArg === 'all'
    const wantN = wantAll ? MAX_PAGES : Math.min(MAX_PAGES, Math.max(1, parseInt(pagesArg, 10) || 3))
    const buffer = q.buffer || (q.url ? Buffer.from(await (await fetch(q.url, { signal: AbortSignal.timeout(30000) })).arrayBuffer()) : null)
    if (!buffer || !buffer.length || buffer.subarray(0, 5).toString() !== '%PDF-') {
      await m.reply('Dokumennya tidak bisa diunduh / bukan PDF yang valid.')
      return
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-pdf-'))
    try {
      const pdfPath = path.join(dir, 'in.pdf')
      fs.writeFileSync(pdfPath, buffer)
      const outPat = path.join(dir, 'hal-%d.png')
      await runGs(['-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=png16m', '-r150', '-dFirstPage=1', `-dLastPage=${wantN}`, `-sOutputFile=${outPat}`, pdfPath])
      const files = fs.readdirSync(dir).filter((f) => f.startsWith('hal-') && f.endsWith('.png')).sort()
      if (!files.length) { await m.reply('Tidak ada halaman yang berhasil dirender — PDF mungkin rusak.'); return }
      const name = String(q.fileName || q.filename || 'dokumen').replace(/\.pdf$/i, '')
      for (let i = 0; i < files.length; i++) {
        const png = fs.readFileSync(path.join(dir, files[i]))
        await sock.sendMessage(m.chat, { image: png, caption: `📄 ${name} — halaman ${i + 1}${files.length === MAX_PAGES && wantAll ? ' (maks ' + MAX_PAGES + ' halaman)' : ''}` }, { quoted: m })
        if (i < files.length - 1) await new Promise((r) => setTimeout(r, 500))
      }
    } finally {
      try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
    }
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['pdfkegambar [jumlah|all] (reply PDF)']
handler.tags = ['tools']

module.exports = handler