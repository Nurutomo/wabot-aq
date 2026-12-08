// plugins/tools/fakecamvid.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/zenith/plugins/tools/fakecamvid.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: fakecamvid, paplivevid, vcam
// Adaptasi: sama seperti fagsocial_video — handler xorizn -> CJS target, tmp ke os.tmpdir();
// generateIPhoneCameraUI versi video disalin verbatim (mode VIDEO kuning).
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const sharp = require('sharp')
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg')
const ffmpeg = require('fluent-ffmpeg')
ffmpeg.setFfmpegPath(ffmpegInstaller.path)

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

function escapeXml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}
function getVideoMetadata(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err)
      const videoStream = (metadata.streams || []).find((s) => s.codec_type === 'video')
      const fileSizeInBits = fs.statSync(filePath).size * 8
      const duration = (metadata.format && metadata.format.duration) || 1
      const realBitrate = Math.round(fileSizeInBits / duration)
      resolve({ width: videoStream ? videoStream.width : 720, height: videoStream ? videoStream.height : 1280, bitrate: realBitrate })
    })
  })
}
async function overlayVideo(inputBuffer, svgOverlay) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-vid-'))
  const inputPath = path.join(tmpDir, 'input.mp4')
  const overlayPath = path.join(tmpDir, 'overlay.png')
  const outputPath = path.join(tmpDir, 'output.mp4')
  try {
    fs.writeFileSync(inputPath, inputBuffer)
    const { width, height, bitrate } = await getVideoMetadata(inputPath)
    await sharp(svgOverlay).png().toFile(overlayPath)
    await new Promise((resolve, reject) => {
      ffmpeg().input(inputPath).input(overlayPath).outputOptions([
        '-filter_complex', '[0:v][1:v]overlay=0:0',
        '-c:v', 'libx264',
        '-b:v', String(bitrate), '-minrate', String(bitrate),
        '-maxrate', String(Math.round(bitrate * 1.05)), '-bufsize', String(Math.round(bitrate * 2)),
        '-preset', 'slow', '-movflags', '+faststart', '-c:a', 'copy', '-pix_fmt', 'yuv420p'
      ]).output(outputPath).on('end', resolve).on('error', reject).run()
    })
    return { out: fs.readFileSync(outputPath), width, height }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  }
}
async function getVideoBuffer(m) {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/video/.test(mime)) return null
  let buf = null
  if (typeof q.download === 'function') buf = await q.download().catch(() => null)
  if (!buf && q !== m && typeof m.download === 'function') buf = await m.download().catch(() => null)
  return buf
}
function generateIPhoneCameraUI(width, height) {
  const baseScale = Math.min(width, height) / 1000;
  
  const topBarY = Math.round(50 * baseScale);
  const flashBadgeY = Math.round(100 * baseScale);
  const shutterY = Math.round(height - (100 * baseScale));
  const modeY = Math.round(shutterY - (90 * baseScale));

  const fontMode = Math.round(22 * baseScale);
  const fontTop = Math.round(18 * baseScale);

  return Buffer.from(`
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <!-- TOP BAR -->
    <path d="M ${Math.round(width * 0.08)} ${topBarY - Math.round(12 * baseScale)} L ${Math.round(width * 0.065)} ${topBarY + Math.round(2 * baseScale)} H ${Math.round(width * 0.085)} L ${Math.round(width * 0.07)} ${topBarY + Math.round(14 * baseScale)} L ${Math.round(width * 0.095)} ${topBarY - Math.round(2 * baseScale)} H ${Math.round(width * 0.075)} Z" fill="#FFCC00"/>

    <text x="${Math.round(width * 0.28)}" y="${topBarY + Math.round(6 * baseScale)}" font-family="-apple-system, Arial, sans-serif" font-size="${fontTop}" font-weight="600" fill="#FFFFFF" text-anchor="middle">HDR</text>

    <g transform="translate(${Math.round(width * 0.5)}, ${topBarY})">
      <circle cx="0" cy="0" r="${Math.round(12 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="${Math.round(3 * baseScale)},${Math.round(3 * baseScale)}"/>
      <circle cx="0" cy="0" r="${Math.round(7 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="0" cy="0" r="${Math.round(3 * baseScale)}" fill="#FFFFFF"/>
    </g>

    <g transform="translate(${Math.round(width * 0.72)}, ${topBarY})">
      <circle cx="0" cy="0" r="${Math.round(11 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="2"/>
      <path d="M 0 -${Math.round(6 * baseScale)} L 0 0 L ${Math.round(5 * baseScale)} 0" stroke="#FFFFFF" stroke-width="2" fill="none"/>
      <circle cx="0" cy="-${Math.round(11 * baseScale)}" r="${Math.round(2 * baseScale)}" fill="#FFFFFF"/>
    </g>

    <g transform="translate(${Math.round(width * 0.92)}, ${topBarY})">
      <circle cx="-${Math.round(5 * baseScale)}" cy="-${Math.round(4 * baseScale)}" r="${Math.round(8 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="${Math.round(5 * baseScale)}" cy="-${Math.round(4 * baseScale)}" r="${Math.round(8 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="0" cy="${Math.round(4 * baseScale)}" r="${Math.round(8 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="1.5"/>
    </g>

    <g transform="translate(${Math.round(width * 0.5)}, ${flashBadgeY})">
      <rect x="-${Math.round(22 * baseScale)}" y="-${Math.round(12 * baseScale)}" width="${Math.round(44 * baseScale)}" height="${Math.round(24 * baseScale)}" rx="${Math.round(3 * baseScale)}" fill="#FFCC00"/>
      <path d="M 0 -${Math.round(7 * baseScale)} L -${Math.round(4 * baseScale)} ${Math.round(1 * baseScale)} H 0 L -${Math.round(2 * baseScale)} ${Math.round(8 * baseScale)} L ${Math.round(4 * baseScale)} -${Math.round(1 * baseScale)} H 0 Z" fill="#000000"/>
    </g>

    <!-- MODE TEXT (VIDEO warna Kuning) -->
    <g transform="translate(0, ${modeY})" font-family="-apple-system, BlinkMacSystemFont, Arial, sans-serif" font-size="${fontMode}" font-weight="500" letter-spacing="1">
      <text x="${Math.round(width * 0.14)}" y="0" fill="#FFFFFF" text-anchor="middle">SLO-MO</text>
      <text x="${Math.round(width * 0.32)}" y="0" fill="#FFCC00" font-weight="600" text-anchor="middle">VIDEO</text>
      <text x="${Math.round(width * 0.50)}" y="0" fill="#FFFFFF" text-anchor="middle">PHOTO</text>
      <text x="${Math.round(width * 0.69)}" y="0" fill="#FFFFFF" text-anchor="middle">SQUARE</text>
      <text x="${Math.round(width * 0.86)}" y="0" fill="#FFFFFF" text-anchor="middle">PANO</text>
    </g>

    <!-- SHUTTER BUTTON (Red Dot Video) -->
    <g transform="translate(0, ${shutterY})">
      <circle cx="${Math.round(width / 2)}" cy="0" r="${Math.round(48 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="${Math.max(3, Math.round(4 * baseScale))}"/>
      <circle cx="${Math.round(width / 2)}" cy="0" r="${Math.round(41 * baseScale)}" fill="#FF3B30"/>

      <g transform="translate(${Math.round(width * 0.90)}, 0)">
        <rect x="-${Math.round(20 * baseScale)}" y="-${Math.round(14 * baseScale)}" width="${Math.round(40 * baseScale)}" height="${Math.round(28 * baseScale)}" rx="${Math.round(5 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M -${Math.round(6 * baseScale)} -${Math.round(14 * baseScale)} L -${Math.round(3 * baseScale)} -${Math.round(18 * baseScale)} H ${Math.round(3 * baseScale)} L ${Math.round(6 * baseScale)} -${Math.round(14 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M -${Math.round(8 * baseScale)} -${Math.round(2 * baseScale)} A ${Math.round(8 * baseScale)} ${Math.round(8 * baseScale)} 0 0 1 ${Math.round(8 * baseScale)} -${Math.round(2 * baseScale)}" stroke="#FFFFFF" stroke-width="2" fill="none"/>
        <path d="M ${Math.round(8 * baseScale)} ${Math.round(2 * baseScale)} A ${Math.round(8 * baseScale)} ${Math.round(8 * baseScale)} 0 0 1 -${Math.round(8 * baseScale)} ${Math.round(2 * baseScale)}" stroke="#FFFFFF" stroke-width="2" fill="none"/>
      </g>
    </g>
  </svg>
  `);
}

const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pfx = usedPrefix || '.'
  const cmd = (command || 'fakecamvid').toLowerCase()
  const buffer = await getVideoBuffer(m)
  if (!buffer) return m.reply('Reply/kirim video dengan caption `' + pfx + cmd + '`')

  await react(conn, m, '⏰')
  try {
    const meta = await new Promise((resolve, reject) => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-vidmeta-'))
      const tmp = path.join(tmpDir, 'in.mp4')
      fs.writeFileSync(tmp, buffer)
      ffmpeg.ffprobe(tmp, (err, md) => {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
        if (err) return reject(err)
        const vs = (md.streams || []).find((s) => s.codec_type === 'video')
        resolve({ width: vs ? vs.width : 720, height: vs ? vs.height : 1280 })
      })
    })
    const svgOverlay = generateIPhoneCameraUI(meta.width, meta.height)
    const { out } = await overlayVideo(buffer, svgOverlay)
    await sock.sendMessage(m.chat, { video: out, mimetype: 'video/mp4', caption: '🎥 *iPhone Video Camera Viewfinder*' }, { quoted: m })
    await react(conn, m, '✅')
  } catch (e) {
    console.error('[fakecamvid]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal memproses video: ' + (e.message || e))
  }
}
handler.help = ['fakecamvid (reply video)']
handler.tags = ['tools']
handler.command = ['fakecamvid', 'paplivevid', 'vcam', 'fad', 'ppl']
handler.limit = true
module.exports = handler
