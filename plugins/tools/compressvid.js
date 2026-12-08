// plugins/tools/compressvid.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: richbot plugins/convert/compressvid.js
// Lisensi sumber: ISC (richbot) — disalin dengan atribusi, hormati lisensi.
// Perintah: compressvid
// Adaptasi: handler config-style richbot (m.react, spawn ffmpeg) -> handler CJS
// target; ffmpeg via @ffmpeg-installer/ffmpeg (spawn langsung, tanpa shell); tmp di
// os.tmpdir() dengan cleanup; gambar juga dikompres via sharp.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const sharp = require('sharp')
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg')
const FFMPEG_BIN = (ffmpegInstaller && ffmpegInstaller.path) || 'ffmpeg'

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

async function getImageBuffer(m) {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/image/.test(mime)) return null
  let buf = null
  if (typeof q.download === 'function') buf = await q.download().catch(() => null)
  if (!buf && q !== m && typeof m.download === 'function') buf = await m.download().catch(() => null)
  return buf
}

const fmtSize = (b) => b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : (b / 1024).toFixed(1) + ' KB'
function compressVideoBuffer(buffer, mode) {
  const presets = {
    hd: { scale: 1080, crf: '24', ab: '128k' },
    auto: { scale: 720, crf: '28', ab: '96k' },
    ultra: { scale: 480, crf: '33', ab: '64k' }
  }
  const cfg = presets[mode] || presets.auto
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-cvid-'))
  const inFile = path.join(tmpDir, 'in.mp4')
  const outFile = path.join(tmpDir, 'out.mp4')
  fs.writeFileSync(inFile, buffer)
  return new Promise((resolve, reject) => {
    const vf = "scale='min(" + cfg.scale + ",iw)':-2"
    const proc = spawn(FFMPEG_BIN, ['-y', '-i', inFile, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', cfg.crf, '-c:a', 'aac', '-b:a', cfg.ab, '-movflags', '+faststart', outFile])
    let errLog = ''
    proc.stderr.on('data', (d) => { errLog += d.toString() })
    proc.on('error', (err) => { try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}; reject(err) })
    proc.on('close', (code) => {
      try {
        if (code !== 0 || !fs.existsSync(outFile)) throw new Error(errLog.split('\n').slice(-3).join(' ') || 'FFmpeg gagal mengompres video.')
        const out = fs.readFileSync(outFile)
        fs.rmSync(tmpDir, { recursive: true, force: true })
        resolve(out)
      } catch (e) {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
        reject(e)
      }
    })
  })
}
const handler = async (m, { conn, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/^(video|image)\//.test(mime)) {
    return m.reply('🎬 *KOMPRES VIDEO & MEDIA*\n\nKirim atau reply video/gambar dengan perintah:\n• `' + (usedPrefix || '.') + (command || 'compressvid') + '` — Mode seimbang (720p)\n• `' + (usedPrefix || '.') + (command || 'compressvid') + ' hd` — Mode jernih (1080p)\n• `' + (usedPrefix || '.') + (command || 'compressvid') + ' ultra` — Ukuran super hemat (480p)')
  }
  const mode = ['hd', 'ultra', 'auto'].includes(((args && args[0]) || '').toLowerCase()) ? args[0].toLowerCase() : 'auto'
  await react(conn, m, '⏳')
  try {
    let media = null
    if (typeof q.download === 'function') media = await q.download().catch(() => null)
    if (!media && q !== m && typeof m.download === 'function') media = await m.download().catch(() => null)
    if (!media) throw new Error('Gagal mengunduh media.')
    if (/^image\//i.test(mime)) {
      const qlt = mode === 'hd' ? 78 : mode === 'ultra' ? 42 : 60
      const out = await sharp(media, { failOn: 'none' }).rotate().jpeg({ quality: qlt, mozjpeg: true }).toBuffer()
      const saved = Math.max(0, Math.round((1 - out.length / media.length) * 100))
      await sock.sendMessage(m.chat, { image: out, caption: '🗜️ *Kompres Gambar (' + mode.toUpperCase() + ')*\n• ' + fmtSize(media.length) + ' ➔ ' + fmtSize(out.length) + ' (Hemat ' + saved + '%)' }, { quoted: m })
    } else {
      const out = await compressVideoBuffer(media, mode)
      const saved = Math.max(0, Math.round((1 - out.length / media.length) * 100))
      await sock.sendMessage(m.chat, { video: out, mimetype: 'video/mp4', caption: '🎬 *Kompres Video (' + mode.toUpperCase() + ')*\n• ' + fmtSize(media.length) + ' ➔ ' + fmtSize(out.length) + ' (Hemat ' + saved + '%)' }, { quoted: m })
    }
    await react(conn, m, '✅')
  } catch (e) {
    await react(conn, m, '❌')
    return m.reply('❌ *Gagal mengompres media:* ' + (e.message || e))
  }
}
handler.help = ['compressvid [hd|ultra]']
handler.tags = ['tools']
handler.command = ['compressvid', 'comp']
handler.limit = true
module.exports = handler
