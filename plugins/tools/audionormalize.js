// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audionormalize.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audionormalize.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audionormalize.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audionormalize.js): .audionormalize
// [loud|soft|extreme] (reply audio) — samakan kekerasan audio ke target
// loudness (EBU R128 loudnorm): default -16 LUFS, loud -14, soft -23,
// extreme -10. Hasil voice note.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024

const MODES = {
  normal: { target: -16, desc: 'Normal (-16 LUFS)' },
  loud: { target: -14, desc: 'Loud (-14 LUFS)' },
  soft: { target: -23, desc: 'Soft (-23 LUFS)' },
  extreme: { target: -10, desc: 'Extreme (-10 LUFS)' }
}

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
  name: 'audionormalize',
  alias: ['dnr'],
  category: 'tools',
  description: 'Samakan kekerasan audio (loudnorm)',
  usage: '.audionormalize [loud|soft|extreme] (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const modeName = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0] || 'normal'
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const mode = MODES[modeName]
  if (!mode) return m.reply(`❌ Mode tidak dikenal: ${modeName}\n\nMode: normal, loud, soft, extreme\nContoh: ${p}audionormalize loud`)
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply(`🔊 *Audio Normalize*\n\nReply audio yang mau dinormalisasi.\n\nMode: normal, loud, soft, extreme\nContoh: ${p}audionormalize loud`)
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const filter = `loudnorm=I=${mode.target}:TP=-1.5:LRA=11`
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audionormalize-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', filter, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🔊 *Audio Normalize* — ${mode.desc}`)
  } catch (e) {
    await m.reply(`🔊 *Audio Normalize*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audionormalize', 'dnr']
handler.help = ['audionormalize [mode] (reply audio)']
handler.tags = ['tools']

module.exports = handler