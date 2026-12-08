// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiovol.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiovol.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiovol.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiovol.js): .audiovol <persen>
// (reply audio) — ubah volume: 200 = 2x lebih keras, 50 = setengah.
// Filter ffmpeg volume, hasil voice note.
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

const config = {
  name: 'audiovol',
  alias: ['dvl'],
  category: 'tools',
  description: 'Ubah volume audio (persen)',
  usage: '.audiovol <persen> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const pct = parseFloat(String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || '')
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!pct && pct !== 0) return m.reply(`🔊 *Audio Volume*\n\nContoh: ${p}audiovol 200 = 2x lebih keras\nContoh: ${p}audiovol 50 = setengah volume\n\nReply audio lalu ketik perintah ini.`)
  if (pct < 0 || pct > 1000) return m.reply('❌ Persen volume 0-1000.')
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('🔊 Reply audio yang mau diubah volumenya.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audiovol-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', `volume=${(pct / 100).toFixed(3)}`, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🔊 *Audio Volume* — ${pct}%`)
  } catch (e) {
    await m.reply(`🔊 *Audio Volume*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audiovol', 'dvl']
handler.help = ['audiovol <persen> (reply audio)']
handler.tags = ['tools']

module.exports = handler