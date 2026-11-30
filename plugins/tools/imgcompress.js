// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-imgcompress.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-imgcompress.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-imgcompress.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/imgcompress.js): .imgcompress [kualitas]
// (reply gambar) — kompres gambar dengan sharp: turunkan kualitas JPEG /
// resize bila diminta, kirim gambar hasil + info ukuran lama vs baru.
// Tanpa API, tanpa key.
const sharp = require('sharp')

const MAX_BYTES = 20 * 1024 * 1024

async function pickImage(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    if (/image/i.test(mime) || /imageMessage/.test(String(q.mtype || ''))) {
      const buf = await q.download()
      if (Buffer.isBuffer(buf) && buf.length > 100) return buf
    }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download()
    if (Buffer.isBuffer(buf) && buf.length > 100) return buf
  }
  return null
}

const config = {
  name: 'imgcompress',
  alias: ['imgc'],
  category: 'tools',
  description: 'Kompres gambar (reply gambar) via sharp',
  usage: '.imgcompress [kualitas 10-95] [lebar]'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const quality = Math.min(Math.max(parseInt(args[0], 10) || 70, 10), 95)
  const width = parseInt(args[1], 10) || 0
  const src = await pickImage(m).catch(() => null)
  if (!src) return m.reply(`🗜️ *Image Compress*\n\nReply gambar yang mau dikompres.\n\nContoh: ${p}imgcompress\nContoh: ${p}imgcompress 50\nContoh: ${p}imgcompress 60 1280`)
  if (src.length > MAX_BYTES) return m.reply('❌ Gambar terlalu besar (maks 20 MB).')
  try {
    let pipe = sharp(src)
    const meta = await pipe.metadata()
    if (width && width >= 100 && width <= 4000 && meta.width && meta.width > width) pipe = pipe.resize(width)
    const format = meta.format === 'png' ? 'png' : meta.format === 'webp' ? 'webp' : 'jpeg'
    let out
    if (format === 'png') out = await pipe.png({ compressionLevel: 9 }).toBuffer()
    else if (format === 'webp') out = await pipe.webp({ quality }).toBuffer()
    else out = await pipe.jpeg({ quality, mozjpeg: true }).toBuffer()
    if (!out || out.length < 100) throw new Error('hasil kompres kosong')
    const beforeKb = (src.length / 1024).toFixed(0)
    const afterKb = (out.length / 1024).toFixed(0)
    const saved = Math.max(0, Math.round((1 - out.length / src.length) * 100))
    await sock.sendMessage(m.chat, {
      image: out,
      caption: `🗜️ *Image Compress*\n\nSebelum: ${beforeKb} KB\nSesudah: ${afterKb} KB\nHemat: ${saved}% (kualitas ${quality}${width ? `, lebar ${width}px` : ''})`
    }, { quoted: m })
  } catch (e) {
    await m.reply(`🗜️ *Image Compress*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['imgcompress', 'imgc']
handler.help = ['imgcompress [kualitas]']
handler.tags = ['tools']

module.exports = handler