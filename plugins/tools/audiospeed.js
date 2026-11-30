// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiospeed.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiospeed.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiospeed.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiospeed.js): .audiospeed <0.25-4.0>
// (reply audio) — ubah kecepatan tanpa ubah pitch (atempo; dirantai bila
// di luar 0.5-2.0 karena satu atempo maks 2.0). Hasil voice note.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024

async function quotedAudio(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    const mt = String(q.mtype || '')
    if (/audio|video/i.test(mime) || /audio|ptt|video/.test(mt)) {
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

// atempo hanya menerima 0.5-2.0 per filter — rantai untuk nilai ekstrem
function atempoChain(speed) {
  const parts = []
  let s = speed
  while (s > 2.0) { parts.push('atempo=2.0'); s /= 2 }
  while (s < 0.5) { parts.push('atempo=0.5'); s /= 0.5 }
  parts.push(`atempo=${s.toFixed(3)}`)
  return parts.join(',')
}

const config = {
  name: 'audiospeed',
  alias: ['dsp'],
  category: 'tools',
  description: 'Ubah kecepatan audio 0.25x-4x (pitch tetap)',
  usage: '.audiospeed <0.25-4.0> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const speed = parseFloat(String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || '')
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!speed) return m.reply(`⏩ *Audio Speed*\n\nContoh: ${p}audiospeed 0.5 (setengah kecepatan)\nContoh: ${p}audiospeed 2.0 (2x cepat)\n\nRentang: 0.25 - 4.0. Reply audio lalu ketik perintah ini.`)
  if (speed < 0.25 || speed > 4) return m.reply('❌ Kecepatan harus 0.25 - 4.0.')
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('⏩ Reply audio yang mau diubah kecepatannya.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audiospeed-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', atempoChain(speed), '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`⏩ *Audio Speed* — ${speed}x`)
  } catch (e) {
    await m.reply(`⏩ *Audio Speed*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audiospeed', 'dsp']
handler.help = ['audiospeed <0.25-4.0> (reply audio)']
handler.tags = ['tools']

module.exports = handler