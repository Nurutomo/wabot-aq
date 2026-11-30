// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-media.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-media.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-media.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: mp4toaudio (convert/mp4toaudio.js) — video jadi audio
// (mp3/wav/flac/aac/m4a/ogg/opus/wma); toaud (tools/toaud.js) — video/vn
// jadi MP3; thumbnail (convert/thumbnail.js) — ambil frame video atau potong
// klip pendek; vid2gif (convert/vid2gif.js) — video jadi GIF; vidcompress
// (tools/vidcompress.js) — kompres video; videoconvert (convert/videoconvert.js)
// — ubah container video. Semua via ffmpeg lokal (/usr/bin/ffmpeg, pola
// execFile yang sama dipakai rewrite Wave 1 tools-B). Ditulis dari nol.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 50 * 1024 * 1024
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
async function getMedia(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') { try { const b = await q.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  if (typeof m.download === 'function') { try { const b = await m.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  return null
}
function tmpFile(ext) { return path.join(os.tmpdir(), 'rara-ot-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext) }
async function runFfmpeg(args, ms = 120000) {
  await run('ffmpeg', ['-y', '-v', 'error', ...args], { timeout: ms })
}

const config = {
  name: 'mp4toaudio',
  alias: ['mp4toaudio', 'toaud', 'thumbnail', 'vid2gif', 'vidcompress', 'videoconvert', 'mp', 'thu', 'vid2', 'vidc', 'vide'],
  category: 'tools',
  description: 'Konversi media via ffmpeg: video→audio, thumbnail, GIF, kompres, convert',
  usage: '.mp4toaudio <format> (reply video) | .toaud (reply video/vn) | .thumbnail [detik]|video [detik] (reply video) | .vid2gif [detik] [resolusi] [fps] | .vidcompress [kualitas] | .videoconvert <format>'
}
const AUDIO_FORMATS = {
  mp3: { ext: 'mp3', codec: 'libmp3lame', mime: 'audio/mpeg' },
  wav: { ext: 'wav', codec: 'pcm_s16le', mime: 'audio/wav' },
  flac: { ext: 'flac', codec: 'flac', mime: 'audio/flac' },
  aac: { ext: 'aac', codec: 'aac', mime: 'audio/aac' },
  m4a: { ext: 'm4a', codec: 'aac', mime: 'audio/mp4' },
  ogg: { ext: 'ogg', codec: 'libvorbis', mime: 'audio/ogg' },
  opus: { ext: 'opus', codec: 'libopus', mime: 'audio/ogg; codecs=opus' },
  wma: { ext: 'wma', codec: 'wmav2', mime: 'audio/x-ms-wma' }
}
const VIDEO_FORMATS = ['mp4', 'mkv', 'avi', 'mov', 'webm', 'flv', '3gp', 'wmv', 'gif', 'ts', 'ogv']

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'mp': 'mp4toaudio', 'thu': 'thumbnail', 'vid2': 'vid2gif', 'vidc': 'vidcompress', 'vide': 'videoconvert' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const sock = getSock(m, ctx)
  const sendFile = async (buf, kind, opts) => {
    if (!sock) throw new Error('sock tidak tersedia')
    await sock.sendMessage(m.chat, { [kind]: buf, ...opts }, { quoted: m })
  }

  if (cmd === 'mp4toaudio') {
    const fmt = (text.split(/\s+/)[0] || 'mp3').toLowerCase()
    if (!AUDIO_FORMATS[fmt]) return m.reply('🎵 *MP4 to Audio*\n\nFormat: ' + Object.keys(AUDIO_FORMATS).join(', ') + '\n\n' + p + 'mp4toaudio <format> (reply video)')
    const buf = await getMedia(m)
    if (!buf) return m.reply('🎵 *MP4 to Audio*\n\nReply video yang mau di-extract audionya.')
    if (buf.length > MAX_IN) return m.reply('🎵 Video terlalu besar (max 50 MB).')
    const inPath = tmpFile('mp4'); const outPath = tmpFile(AUDIO_FORMATS[fmt].ext)
    try {
      fs.writeFileSync(inPath, buf)
      await runFfmpeg(['-i', inPath, '-vn', '-c:a', AUDIO_FORMATS[fmt].codec, '-q:a', '2', outPath])
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil ffmpeg kosong')
      await sendFile(out, 'audio', { mimetype: AUDIO_FORMATS[fmt].mime, fileName: 'audio.' + AUDIO_FORMATS[fmt].ext })
      return null
    } catch { return m.reply('❌ Gagal convert audio. Pastikan videonya valid.') }
    finally { try { fs.unlinkSync(inPath) } catch {} try { fs.unlinkSync(outPath) } catch {} }
  }

  if (cmd === 'toaud') {
    const buf = await getMedia(m)
    if (!buf) return m.reply('🎵 *ToAud*\n\nReply atau kirim video/audio yang ingin diubah menjadi MP3.')
    if (buf.length > MAX_IN) return m.reply('🎵 File terlalu besar (max 50 MB).')
    const inPath = tmpFile('in'); const outPath = tmpFile('mp3')
    try {
      fs.writeFileSync(inPath, buf)
      await runFfmpeg(['-i', inPath, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', outPath])
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil ffmpeg kosong')
      await sendFile(out, 'audio', { mimetype: 'audio/mpeg', fileName: 'audio.mp3' })
      return null
    } catch { return m.reply('❌ Gagal mengonversi media ke audio.') }
    finally { try { fs.unlinkSync(inPath) } catch {} try { fs.unlinkSync(outPath) } catch {} }
  }

  if (cmd === 'thumbnail') {
    const parts = text.split(/\s+/)
    const isClip = parts[0] === 'video'
    const sec = parseFloat(isClip ? parts[1] : parts[0]) || 1
    const buf = await getMedia(m)
    if (!buf) return m.reply('🖼️ *Thumbnail*\n\n' + p + 'thumbnail [detik] (reply video)\n' + p + 'thumbnail video [mulai] [durasi] (reply video)')
    if (buf.length > MAX_IN) return m.reply('🖼️ Video terlalu besar (max 50 MB).')
    const inPath = tmpFile('mp4')
    try {
      fs.writeFileSync(inPath, buf)
      if (isClip) {
        const dur = parseFloat(parts[2]) || 3
        const outPath = tmpFile('mp4')
        try {
          await runFfmpeg(['-ss', String(sec), '-i', inPath, '-t', String(Math.min(dur, 10)), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', outPath])
          const out = fs.readFileSync(outPath)
          if (!out.length) throw new Error('hasil kosong')
          await sendFile(out, 'video', { caption: '🎬 Klip dari detik ' + sec + ' (' + dur + ' dtk)', mimetype: 'video/mp4' })
          return null
        } finally { try { fs.unlinkSync(outPath) } catch {} }
      }
      const outPath = tmpFile('jpg')
      try {
        await runFfmpeg(['-ss', String(sec), '-i', inPath, '-frames:v', '1', '-q:v', '2', outPath])
        const out = fs.readFileSync(outPath)
        if (!out.length) throw new Error('hasil kosong')
        await sendFile(out, 'image', { caption: '🖼️ Thumbnail detik ' + sec })
        return null
      } finally { try { fs.unlinkSync(outPath) } catch {} }
    } catch { return m.reply('❌ Gagal ambil frame — mungkin video rusak / codec gak didukung. Coba ' + p + 'thumbnail <detik> lain.') }
    finally { try { fs.unlinkSync(inPath) } catch {} }
  }

  if (cmd === 'vid2gif') {
    const parts = text.split(/\s+/)
    const sec = parseFloat(parts[0]) || 0
    const res = parseInt(parts[1], 10) || 320
    const fps = Math.min(15, Math.max(1, parseInt(parts[2], 10) || 10))
    const buf = await getMedia(m)
    if (!buf) return m.reply('🎞️ *Video to GIF*\n\n' + p + 'vid2gif (reply video)\n' + p + 'vid2gif <detik> (reply video)\n' + p + 'vid2gif <detik> <resolusi> (reply video)\n' + p + 'vid2gif <detik> <resolusi> <fps> (reply video)')
    if (buf.length > MAX_IN) return m.reply('🎞️ Video terlalu besar (max 50 MB).')
    const inPath = tmpFile('mp4'); const outPath = tmpFile('gif')
    try {
      fs.writeFileSync(inPath, buf)
      await runFfmpeg(['-ss', String(sec), '-i', inPath, '-t', '3', '-vf', 'fps=' + fps + ',scale=' + res + ':-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse', '-loop', '0', outPath])
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil kosong')
      await sendFile(out, 'video', { caption: '🎞️ GIF dari detik ' + sec, mimetype: 'video/mp4', gifPlayback: true })
      return null
    } catch { return m.reply('❌ Gagal bikin GIF. Pastikan videonya valid.') }
    finally { try { fs.unlinkSync(inPath) } catch {} try { fs.unlinkSync(outPath) } catch {} }
  }

  if (cmd === 'vidcompress') {
    const quality = (text.split(/\s+/)[0] || 'medium').toLowerCase()
    const crf = { low: 32, medium: 28, high: 23 }[quality] ?? 28
    const buf = await getMedia(m)
    if (!buf) return m.reply('🗜️ *Vidcompress*\n\nReply video dengan command ' + p + 'vidcompress\n\nKualitas: low | medium | high')
    if (buf.length > 100 * 1024 * 1024) return m.reply('🗜️ Video terlalu besar (max 100 MB).')
    const inPath = tmpFile('mp4'); const outPath = tmpFile('mp4')
    try {
      fs.writeFileSync(inPath, buf)
      await runFfmpeg(['-i', inPath, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-crf', String(crf), '-preset', 'fast', '-c:a', 'aac', '-b:a', '128k', outPath], 180000)
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil kosong')
      await sendFile(out, 'video', { caption: '🗜️ Video dikompres (' + (buf.length / 1048576).toFixed(1) + ' MB → ' + (out.length / 1048576).toFixed(1) + ' MB, kualitas ' + quality + ')', mimetype: 'video/mp4' })
      return null
    } catch (e) { return m.reply('❌ Gagal kompres video: ' + String(e?.message || e).slice(0, 100) + '\n\nPastikan video valid dan tidak terlalu panjang (max 5 menit).') }
    finally { try { fs.unlinkSync(inPath) } catch {} try { fs.unlinkSync(outPath) } catch {} }
  }

  if (cmd === 'videoconvert') {
    const fmt = (text.split(/\s+/)[0] || '').toLowerCase()
    if (!VIDEO_FORMATS.includes(fmt)) return m.reply('🎬 *Video Convert*\n\nFormat: ' + VIDEO_FORMATS.join(', ') + '\n\n' + p + 'videoconvert <format> (reply video)')
    const buf = await getMedia(m)
    if (!buf) return m.reply('🎬 *Video Convert*\n\nReply video yang mau di-convert.')
    if (buf.length > MAX_IN) return m.reply('🎬 Video terlalu besar (max 50 MB).')
    const inPath = tmpFile('mp4'); const outPath = tmpFile(fmt)
    try {
      fs.writeFileSync(inPath, buf)
      const args = ['-i', inPath]
      if (fmt === 'gif') args.push('-vf', 'fps=10,scale=320:-1:flags=lanczos', '-loop', '0')
      else args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac')
      args.push(outPath)
      await runFfmpeg(args)
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil kosong')
      if (fmt === 'gif') await sendFile(out, 'video', { caption: '🎬 Convert ke GIF', mimetype: 'video/mp4', gifPlayback: true })
      else await sendFile(out, 'video', { caption: '🎬 Convert ke ' + fmt.toUpperCase(), mimetype: 'video/' + fmt })
      return null
    } catch { return m.reply('❌ Gagal convert video.') }
    finally { try { fs.unlinkSync(inPath) } catch {} try { fs.unlinkSync(outPath) } catch {} }
  }

  return m.reply('🎬 *Media Tools*\n\n' + p + 'mp4toaudio <format> (reply video)\n' + p + 'toaud (reply video/vn)\n' + p + 'thumbnail [detik] (reply video)\n' + p + 'vid2gif [detik] [resolusi] [fps]\n' + p + 'vidcompress [low|medium|high]\n' + p + 'videoconvert <format>')
}

handler.command = ['mp4toaudio', 'toaud', 'thumbnail', 'vid2gif', 'vidcompress', 'videoconvert', 'mp', 'thu', 'vid2', 'vidc', 'vide']
handler.help = ['mp4toaudio <format>', 'toaud', 'thumbnail [detik]', 'vid2gif [detik]', 'vidcompress [kualitas]', 'videoconvert <format>']
handler.tags = ['tools']
module.exports = handler