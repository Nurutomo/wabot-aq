// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audioloop.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audioloop.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audioloop.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audioloop.js): .audioloop <jumlah>
// (reply audio) — putar ulang audio N kali (stream_loop); .audioloop
// <jumlah> fade <detik> — loop + fade out halus di akhir. Hasil voice note.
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
  name: 'audioloop',
  alias: ['aop'],
  category: 'tools',
  description: 'Putar ulang audio N kali (opsional fade akhir)',
  usage: '.audioloop <jumlah> [fade <detik>] (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const count = parseInt(args[0], 10)
  if (!count) {
    return m.reply(`🔁 *Audio Loop*\n\nContoh: ${p}audioloop 3 (putar 3x)\nContoh: ${p}audioloop 3 fade 2 (putar 3x + fade out 2 detik di akhir)\n\nJumlah: 2-10. Reply audio lalu ketik perintah ini.`)
  }
  if (count < 2 || count > 10) return m.reply('❌ Jumlah loop 2-10.')
  let fadeSec = 0
  const fadeIdx = args.findIndex((a) => a.toLowerCase() === 'fade')
  if (fadeIdx >= 0) {
    fadeSec = parseFloat(args[fadeIdx + 1])
    if (Number.isNaN(fadeSec) || fadeSec <= 0 || fadeSec > 30) return m.reply('❌ Fade harus 0-30 detik.')
  }
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('🔁 Reply audio yang mau di-loop.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audioloop-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    const filter = fadeSec > 0 ? ['-af', `afade=t=out:st=0:d=${fadeSec}`] : []
    // fade out di akhir loop butuh durasi total — pakai atrim? Sederhana:
    // loop dulu tanpa fade, lalu pasang fade out dari durasi hasil.
    await run('ffmpeg', ['-y', '-v', 'error', '-stream_loop', String(count - 1), '-i', inPath, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    let out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    if (fadeSec > 0) {
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', outPath], { timeout: 30000 })
      const dur = parseFloat(String(stdout || '').trim())
      if (dur && dur > fadeSec) {
        const out2 = path.join(dir, 'out2.ogg')
        await run('ffmpeg', ['-y', '-v', 'error', '-i', outPath, '-af', `afade=t=out:st=${(dur - fadeSec).toFixed(2)}:d=${fadeSec}`, '-c:a', 'libopus', '-b:a', '64k', out2], { timeout: 120000 })
        out = fs.readFileSync(out2)
      }
    }
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🔁 *Audio Loop* — ${count}x${fadeSec ? ` + fade out ${fadeSec}s` : ''}`)
  } catch (e) {
    await m.reply(`🔁 *Audio Loop*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audioloop', 'aop']
handler.help = ['audioloop <jumlah> (reply audio)']
handler.tags = ['tools']

module.exports = handler