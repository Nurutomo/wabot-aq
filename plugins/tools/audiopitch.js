// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiopitch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiopitch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiopitch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiopitch.js): .audiopitch <semitone>
// (reply audio) — naikkan/turunkan nada: +2 = naik 2 semitone, -3 = turun
// 3 semitone. Teknik: asetrate (ubah pitch) + atempo kompensasi (tempo
// tetap). Rentang -12..+12 semitone. Hasil voice note.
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
  name: 'audiopitch',
  alias: ['dpt'],
  category: 'tools',
  description: 'Ubah nada audio per semitone (-12..+12)',
  usage: '.audiopitch <semitone> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || ''
  const semis = parseFloat(raw)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!raw || Number.isNaN(semis)) {
    return m.reply(`🎵 *Audio Pitch*\n\nNaikkan/turunkan nada audio.\n\nContoh: ${p}audiopitch +2 (naik 2 semitone)\nContoh: ${p}audiopitch -3 (turun 3 semitone)\n\nRentang: -12 sampai +12. Reply audio lalu ketik perintah ini.`)
  }
  if (semis < -12 || semis > 12) return m.reply('❌ Semitone harus -12 sampai +12.')
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('🎵 Reply audio yang mau diubah nadanya.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const ratio = Math.pow(2, semis / 12)
  const filter = `asetrate=44100*${ratio.toFixed(4)},aresample=44100,atempo=${(1 / ratio).toFixed(4)}`
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audiopitch-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', filter, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🎵 *Audio Pitch* — ${semis > 0 ? '+' : ''}${semis} semitone`)
  } catch (e) {
    await m.reply(`🎵 *Audio Pitch*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audiopitch', 'dpt']
handler.help = ['audiopitch <semitone> (reply audio)']
handler.tags = ['tools']

module.exports = handler