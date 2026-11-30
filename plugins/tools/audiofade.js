// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiofade.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiofade.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiofade.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiofade.js): .audiofade in <detik>
// | out <detik> | both <in> <out> | smooth <detik> (reply audio) — tambah
// fade in/out (afade). Durasi audio dibaca via ffprobe. Hasil voice note.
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

async function probeDuration(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { timeout: 30000 })
  const d = parseFloat(String(stdout || '').trim())
  if (!d || d <= 0) throw new Error('durasi audio tidak terbaca')
  return d
}

const config = {
  name: 'audiofade',
  alias: ['dfd'],
  category: 'tools',
  description: 'Tambah fade in/out ke audio',
  usage: '.audiofade in|out|both|smooth <detik> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const sub = (args[0] || '').toLowerCase()
  const help = `🎚️ *Audio Fade*\n\n1. ${p}audiofade in <detik> — Fade in awal\n2. ${p}audiofade out <detik> — Fade out akhir\n3. ${p}audiofade both <in> <out> — Fade in + out\n4. ${p}audiofade smooth <detik> — Fade in+out halus\n\nReply audio lalu ketik perintah ini.`
  if (!sub) return m.reply(help)
  let fadeIn = 0
  let fadeOut = 0
  let label = ''
  const num = (i) => parseFloat(args[i])
  if (sub === 'in') { fadeIn = num(1); label = `fade in ${fadeIn}s` }
  else if (sub === 'out') { fadeOut = num(1); label = `fade out ${fadeOut}s` }
  else if (sub === 'both') { fadeIn = num(1); fadeOut = num(2); label = `fade in ${fadeIn}s + fade out ${fadeOut}s` }
  else if (sub === 'smooth') { fadeIn = num(1); fadeOut = fadeIn; label = `smooth fade ${fadeIn}s` }
  else return m.reply(`❌ Mode tidak dikenal: ${sub}\n\n${help}`)
  const bad = (v) => Number.isNaN(v) || v <= 0 || v > 60
  if (sub === 'in' && bad(fadeIn)) return m.reply(`❌ Durasi fade harus 0-60 detik.\n\n${help}`)
  if (sub === 'out' && bad(fadeOut)) return m.reply(`❌ Durasi fade harus 0-60 detik.\n\n${help}`)
  if (sub === 'both' && (bad(fadeIn) || bad(fadeOut))) return m.reply(`❌ Durasi fade harus 0-60 detik.\n\n${help}`)
  if (sub === 'smooth' && bad(fadeIn)) return m.reply(`❌ Durasi fade harus 0-60 detik.\n\n${help}`)
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('🎚️ Reply audio yang mau ditambah fade.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audiofade-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    const dur = await probeDuration(inPath)
    if (fadeIn + fadeOut >= dur) return m.reply(`❌ Total fade (${fadeIn + fadeOut}s) melebihi durasi audio (${dur.toFixed(1)}s).`)
    const filters = []
    if (fadeIn > 0) filters.push(`afade=t=in:st=0:d=${fadeIn}`)
    if (fadeOut > 0) filters.push(`afade=t=out:st=${(dur - fadeOut).toFixed(2)}:d=${fadeOut}`)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', filters.join(','), '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🎚️ *Audio Fade* — ${label}`)
  } catch (e) {
    await m.reply(`🎚️ *Audio Fade*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audiofade', 'dfd']
handler.help = ['audiofade in|out|both <detik> (reply audio)']
handler.tags = ['tools']

module.exports = handler