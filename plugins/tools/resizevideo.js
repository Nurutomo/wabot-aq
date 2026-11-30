// plugins/tools/resizevideo.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/zenith/plugins/tools/resizevideo.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: resizevideo, resizevid
// Adaptasi: handler xorizn (m.args/m.react) -> handler CJS target; ffmpeg via
// @ffmpeg-installer/ffmpeg + fluent-ffmpeg; tmp di os.tmpdir().
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg')
const ffmpeg = require('fluent-ffmpeg')
ffmpeg.setFfmpegPath(ffmpegInstaller.path)

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pfx = usedPrefix || '.'
  const cmd = command || 'resizevideo'
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/video/.test(mime)) {
    return m.reply('📹 *RESIZE VIDEO*\n\nReply video lalu gunakan:\n' + pfx + 'resizevideo\n' + pfx + 'resizevideo 640\n\nUkuran yang tersedia: 360, 480, 640, 720, 1080')
  }
  const widthArg = Number.parseInt((args && args[0]) || '', 10)
  const allowed = [360, 480, 640, 720, 1080]
  try {
    let buffer = null
    if (typeof q.download === 'function') buffer = await q.download().catch(() => null)
    if (!buffer && q !== m && typeof m.download === 'function') buffer = await m.download().catch(() => null)
    if (!buffer || !buffer.length) throw new Error('Video gagal diunduh.')
    if (buffer.length > 60 * 1024 * 1024) return m.reply('Ukuran video terlalu besar. Maksimal 60 MB.')
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-resizevid-'))
    const input = path.join(tempDir, 'input.mp4')
    const output = path.join(tempDir, 'output.mp4')
    try {
      fs.writeFileSync(input, buffer)
      const metadata = await new Promise((resolve, reject) => {
        ffmpeg.ffprobe(input, (err, data) => {
          if (err) return reject(err)
          const stream = (data.streams || []).find((s) => s.codec_type === 'video')
          if (!stream || !stream.width || !stream.height) return reject(new Error('Resolusi video tidak dapat dibaca.'))
          resolve({ width: stream.width, height: stream.height })
        })
      })
      if (!Number.isFinite(widthArg)) {
        const list = allowed.map((w) => '• ' + w + 'x' + Math.round((w / metadata.width) * metadata.height)).join('\n')
        return m.reply('📐 Resolusi asli: *' + metadata.width + 'x' + metadata.height + '*\n\nUkuran yang tersedia:\n' + list + '\n\nContoh: ' + pfx + 'resizevideo 640')
      }
      const targetWidth = Math.min(allowed.reduce((best, n) => Math.abs(n - widthArg) < Math.abs(best - widthArg) ? n : best, allowed[0]), metadata.width)
      const targetHeight = Math.round((targetWidth / metadata.width) * metadata.height)
      await m.reply('⏳ Meresize video ke *' + targetWidth + 'x' + targetHeight + '*...')
      await new Promise((resolve, reject) => {
        ffmpeg(input).videoFilters(['scale=' + targetWidth + ':' + targetHeight + ':force_original_aspect_ratio=decrease']).outputOptions(['-c:v libx264', '-preset veryfast', '-crf 23', '-c:a aac']).on('end', resolve).on('error', reject).save(output)
      })
      await sock.sendMessage(m.chat, { video: fs.readFileSync(output), caption: '✅ Video berhasil diresize ke *' + targetWidth + 'x' + targetHeight + '*' }, { quoted: m })
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  } catch (e) {
    console.error('[resizevideo]', e.message)
    return m.reply('Gagal resize video: ' + (e.message || e))
  }
}
handler.help = ['resizevideo [lebar]']
handler.tags = ['tools']
handler.command = ['resizevideo', 'resizevid', 'resi', 'rsz']
handler.limit = true
module.exports = handler
