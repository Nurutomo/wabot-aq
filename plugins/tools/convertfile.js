// plugins/tools/convertfile.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/aurora/plugins/tools/convertfile.js (inti) + src/plugins/tools/convertfile.js (stub)
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: convertfile, cvf
// Adaptasi: runtime aurora (sock xorizn, exec shell `ffmpeg -y -i "in" "out"`) -> handler
// CJS target; audio dikonversi via execFile (tanpa shell — argumen tidak pernah lewat shell);
// gambar via sharp langsung dari buffer (tanpa file temp).
'use strict'

const { execFile } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg')
const sharp = require('sharp')
const FFMPEG_BIN = (ffmpegInstaller && ffmpegInstaller.path) || 'ffmpeg'
const AUDIO_FORMATS = ['mp3', 'wav', 'ogg', 'opus', 'm4a', 'aac', 'flac']
const IMAGE_FORMATS = ['jpeg', 'jpg', 'png', 'webp']

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pfx = usedPrefix || '.'
  const format = (((args && args[0]) || (text || '').trim().split(/\s+/)[0] || '')).toLowerCase().replace(/^\./, '')
  if (!format) {
    return m.reply('CONVERT FILE\n\nReply ke audio/gambar lalu ketik:\n`' + pfx + 'convertfile <format>`\n\nAudio: ' + AUDIO_FORMATS.join(', ') + '\nGambar: ' + IMAGE_FORMATS.join(', '))
  }
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  const isAudio = /^audio\//.test(mime)
  const isImage = /^image\//.test(mime)
  if (!isAudio && !isImage) return m.reply('Reply ke file audio atau gambar dulu.')
  if (isAudio && !AUDIO_FORMATS.includes(format)) return m.reply('Format audio tidak valid. Pilih: ' + AUDIO_FORMATS.join(', '))
  if (isImage && !IMAGE_FORMATS.includes(format)) return m.reply('Format gambar tidak valid. Pilih: ' + IMAGE_FORMATS.join(', '))
  await m.reply('Sedang mengonversi...')
  try {
    let buffer = null
    if (typeof q.download === 'function') buffer = await q.download().catch(() => null)
    if (!buffer && q !== m && typeof m.download === 'function') buffer = await m.download().catch(() => null)
    if (!buffer || !buffer.length) throw new Error('Gagal mengunduh media.')
    if (isAudio) {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-cvf-'))
      const inExt = (mime.split('/')[1] || 'bin').split(';')[0]
      const tempInput = path.join(tmpDir, 'in.' + inExt)
      const tempOutput = path.join(tmpDir, 'out.' + format)
      try {
        fs.writeFileSync(tempInput, buffer)
        await new Promise((resolve, reject) => {
          execFile(FFMPEG_BIN, ['-y', '-i', tempInput, tempOutput], { timeout: 120000 }, (err) => err ? reject(err) : resolve())
        })
        const outBuffer = fs.readFileSync(tempOutput)
        await sock.sendMessage(m.chat, { audio: outBuffer, mimetype: format === 'mp3' ? 'audio/mpeg' : 'audio/' + format, fileName: 'converted.' + format }, { quoted: m })
      } finally {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
      }
    } else {
      const sharpFormat = format === 'jpg' ? 'jpeg' : format
      const outBuffer = await sharp(buffer, { failOn: 'none' })[sharpFormat]().toBuffer()
      await sock.sendMessage(m.chat, { image: outBuffer, mimetype: 'image/' + sharpFormat }, { quoted: m })
    }
    return m.reply('Berhasil dikonversi ke .' + format)
  } catch (e) {
    console.error('[convertfile]', e.message)
    return m.reply('Gagal mengonversi: ' + (e.message || e))
  }
}
handler.help = ['convertfile <format>']
handler.tags = ['tools']
handler.command = ['convertfile', 'cvf', 'conv']
handler.limit = true
module.exports = handler
