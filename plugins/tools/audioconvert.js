// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audioconvert.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audioconvert.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audioconvert.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audioconvert.js): .audioconvert
// <format> (reply audio) — konversi format audio via ffmpeg. Format:
// mp3, wav, flac, aac, m4a, ogg, opus, wma, ac3, amr. Hasil dikirim
// sebagai audio (ogg/opus sebagai voice note). Tanpa API, tanpa key.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024

const FORMATS = {
  mp3: { ext: 'mp3', codec: 'libmp3lame', mime: 'audio/mpeg', desc: 'MP3 (universal)' },
  wav: { ext: 'wav', codec: 'pcm_s16le', mime: 'audio/wav', desc: 'WAV (tanpa kompresi)' },
  flac: { ext: 'flac', codec: 'flac', mime: 'audio/flac', desc: 'FLAC (lossless)' },
  aac: { ext: 'aac', codec: 'aac', mime: 'audio/aac', desc: 'AAC' },
  m4a: { ext: 'm4a', codec: 'aac', mime: 'audio/mp4', desc: 'M4A (AAC)' },
  ogg: { ext: 'ogg', codec: 'libvorbis', mime: 'audio/ogg', desc: 'OGG Vorbis' },
  opus: { ext: 'opus', codec: 'libopus', mime: 'audio/ogg; codecs=opus', desc: 'Opus (voice note)' },
  wma: { ext: 'wma', codec: 'wmav2', mime: 'audio/x-ms-wma', desc: 'WMA' },
  ac3: { ext: 'ac3', codec: 'ac3', mime: 'audio/ac3', desc: 'AC3' },
  amr: { ext: 'amr', codec: 'libopencore_amrnb', mime: 'audio/amr', desc: 'AMR (telepon)' }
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
  name: 'audioconvert',
  alias: ['dcn'],
  category: 'tools',
  description: 'Konversi format audio (mp3/wav/flac/aac/m4a/ogg/opus/wma/ac3/amr)',
  usage: '.audioconvert <format> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const fmtName = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0] || ''
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const names = Object.keys(FORMATS).join(', ')
  if (!fmtName) return m.reply(`🔄 *Audio Convert*\n\nFormat: ${names}\n\nContoh: ${p}audioconvert mp3\n\nReply audio lalu ketik perintah ini.`)
  const fmt = FORMATS[fmtName]
  if (!fmt) return m.reply(`❌ Format tidak dikenal: ${fmtName}\n\nFormat: ${names}`)
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('🔄 Reply audio yang mau dikonversi.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audioconvert-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, `out.${fmt.ext}`)
    fs.writeFileSync(inPath, src)
    const extra = []
    if (fmtName === 'amr') extra.push('-ar', '8000', '-ac', '1')
    if (fmtName === 'opus') extra.push('-ar', '48000')
    if (fmtName === 'ac3') extra.push('-ar', '48000', '-ac', '2')
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-c:a', fmt.codec, ...extra, '-q:a', '2', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    const isPtt = fmtName === 'ogg' || fmtName === 'opus'
    await sock.sendMessage(m.chat, { audio: out, mimetype: fmt.mime, ptt: isPtt, fileName: `audio.${fmt.ext}` }, { quoted: m })
    await m.reply(`🔄 *Audio Convert*\n\nBerhasil convert!\nFormat: ${fmtName.toUpperCase()} (${fmt.desc})\nCodec: ${fmt.codec}\nSize: ${(out.length / 1024).toFixed(0)} KB`)
  } catch (e) {
    await m.reply(`🔄 *Audio Convert*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audioconvert', 'dcn']
handler.help = ['audioconvert <format> (reply audio)']
handler.tags = ['tools']

module.exports = handler