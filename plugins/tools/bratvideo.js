// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-bratvideo.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-bratvideo.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-bratvideo.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/bratvideo.js): .bratvideo <teks> —
// video animasi pendek gaya sampul "brat": latar hijau limau + teks hitam
// blur rendah-resolusi yang bergerak/zoom halus. Referensi memakai paket
// brat-canvas (tidak terinstal di bot) — rewrite memakai sharp + ffmpeg
// yang sudah ada: teks digambar sebagai SVG di resolusi kecil lalu
// diperbesar (efek blur khas brat), 12 frame dengan zoom bertahap,
// di-encode ke MP4 lalu dikirim sebagai video.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')
const sharp = require('sharp')

const run = promisify(execFile)
const BRAT_GREEN = '#8ace00'

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/)
  const lines = []
  let cur = ''
  for (const word of words) {
    if ((cur + ' ' + word).trim().length > maxChars && cur) { lines.push(cur.trim()); cur = word }
    else cur = (cur + ' ' + word).trim()
  }
  if (cur) lines.push(cur)
  return lines.slice(0, 4)
}

const config = {
  name: 'bratvideo',
  alias: ['beo'],
  category: 'tools',
  description: 'Video animasi gaya brat (hijau limau + teks blur)',
  usage: '.bratvideo <teks>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? m.text ?? '').trim().slice(0, 250)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!text) return m.reply(`💚 *Brat Video*\n\nKirim teks untuk brat video.\n\nContoh: ${p}bratvideo hai bang`)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-brat-'))
  try {
    const W = 720
    const H = 720
    const LOW = 240
    const lines = wrapText(text, 14)
    const fontSize = lines.length > 2 ? 44 : 56
    const lineH = fontSize * 1.05
    const totalH = lines.length * lineH
    const startY = (LOW - totalH) / 2 + fontSize * 0.8
    const svgLines = lines.map((line, i) => {
      const y = startY + i * lineH
      return `<text x="${LOW / 2}" y="${y}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${fontSize}" fill="#000000">${escXml(line)}</text>`
    }).join('')
    const svg = `<svg width="${LOW}" height="${LOW}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="${BRAT_GREEN}"/>${svgLines}</svg>`
    const base = await sharp(Buffer.from(svg)).png().toBuffer()
    const FRAMES = 12
    for (let i = 0; i < FRAMES; i++) {
      const zoom = 1 + (i / (FRAMES - 1)) * 0.12
      const size = Math.round(W * zoom)
      const frame = await sharp(base)
        .resize(size, size, { fit: 'fill' })
        .extract({ left: Math.round((size - W) / 2), top: Math.round((size - H) / 2), width: W, height: H })
        .blur(0.6)
        .png()
        .toBuffer()
      fs.writeFileSync(path.join(dir, `f${String(i).padStart(2, '0')}.png`), frame)
    }
    const outPath = path.join(dir, 'brat.mp4')
    await run('ffmpeg', ['-y', '-v', 'error', '-framerate', '6', '-i', path.join(dir, 'f%02d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outPath], { timeout: 60000 })
    const buf = fs.readFileSync(outPath)
    if (buf.length < 1000) throw new Error('video hasil kosong')
    await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: `💚 *Brat Video*\n\n"${text}"` }, { quoted: m })
  } catch (e) {
    await m.reply(`💚 *Brat Video*\n\nGagal membuat brat video: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['bratvideo', 'beo']
handler.help = ['bratvideo <teks>']
handler.tags = ['tools']

module.exports = handler