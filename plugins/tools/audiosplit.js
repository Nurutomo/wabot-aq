// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiosplit.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiosplit.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiosplit.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiosplit.js): .audiosplit trim
// <start> <end> | half | parts <jumlah> (reply audio) — potong audio:
// trim rentang detik (format detik atau m:ss), half = belah dua, parts =
// bagi rata jadi 2-10 bagian. Durasi dibaca via ffprobe. Hasil voice note.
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

function parseTime(s) {
  if (/^\d+:\d{1,2}$/.test(s)) {
    const [m, sec] = s.split(':').map(Number)
    return m * 60 + sec
  }
  const v = parseFloat(s)
  return Number.isNaN(v) ? null : v
}

async function probeDuration(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { timeout: 30000 })
  const d = parseFloat(String(stdout || '').trim())
  if (!d || d <= 0) throw new Error('durasi audio tidak terbaca')
  return d
}

const config = {
  name: 'audiosplit',
  alias: ['dspl'],
  category: 'tools',
  description: 'Potong audio: trim / belah dua / bagi N bagian',
  usage: '.audiosplit trim <start> <end> | half | parts <n>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const sub = (args[0] || '').toLowerCase()
  const help = `✂️ *Audio Split*\n\n${p}audiosplit trim <start> <end> — potong rentang (detik / m:ss)\n${p}audiosplit half — belah dua\n${p}audiosplit parts <jumlah> — bagi rata 2-10 bagian\n\nContoh: ${p}audiosplit trim 5 20\nContoh: ${p}audiosplit parts 3\n\nReply audio lalu ketik perintah ini.`
  if (!sub) return m.reply(help)
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('✂️ Reply audio yang mau dipotong.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audiosplit-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    fs.writeFileSync(inPath, src)
    const dur = await probeDuration(inPath)
    const segments = []
    if (sub === 'trim') {
      const start = parseTime(args[1] || '')
      const end = parseTime(args[2] || '')
      if (start === null || end === null) return m.reply(`❌ Format trim salah.\nContoh: ${p}audiosplit trim 5 20`)
      if (start < 0 || end <= start || end > dur) return m.reply(`❌ Rentang tidak valid (durasi audio ${dur.toFixed(1)}s). Start harus lebih kecil dari end!`)
      segments.push({ start, len: end - start })
    } else if (sub === 'half') {
      const half = dur / 2
      segments.push({ start: 0, len: half }, { start: half, len: dur - half })
    } else if (sub === 'parts') {
      const n = parseInt(args[1], 10)
      if (!n || n < 2 || n > 10) return m.reply(`❌ Parts 2-10.\nContoh: ${p}audiosplit parts 3`)
      const partDur = dur / n
      for (let i = 0; i < n; i++) segments.push({ start: i * partDur, len: partDur })
    } else return m.reply(`❌ Sub-perintah tidak dikenal: ${sub}\n\n${help}`)
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      const outPath = path.join(dir, `out${i}.ogg`)
      await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-ss', String(seg.start.toFixed(2)), '-t', String(seg.len.toFixed(2)), '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil ffmpeg kosong')
      await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    }
    await m.reply(`✂️ *Audio Split* — ${segments.length} bagian terkirim (durasi total ${dur.toFixed(1)}s)`)
  } catch (e) {
    await m.reply(`✂️ *Audio Split*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audiosplit', 'dspl']
handler.help = ['audiosplit trim|half|parts (reply audio)']
handler.tags = ['tools']

module.exports = handler