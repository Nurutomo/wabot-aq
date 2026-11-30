// plugins/tools/spotifyvid.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/zenith/plugins/tools/spotifyvid.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: spotifyvid, fakeplay, spotivid
// Adaptasi: sama seperti fagsocial_video — handler xorizn -> CJS target, tmp ke os.tmpdir();
// generateSpotifyUI + escapeXml disalin verbatim.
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
function generateSpotifyUI(width, height, rawTitle, rawArtist) {
  const title = escapeXml(rawTitle);
  const artist = escapeXml(rawArtist);

  // Perhitungan skala dinamis berdasarkan resolusi video (100% responsif)
  const scale = Math.min(width, height) / 1000;
  
  const fontTitle = Math.round(32 * scale);
  const fontArtist = Math.round(22 * scale);
  const fontTime = Math.round(15 * scale);

  const topY = Math.round(70 * scale);
  const bottomY = Math.round(height - (70 * scale));
  const shadowHeight = Math.round(height * 0.55);

  return Buffer.from(`
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <!-- Gradasi Shadow Bawah Pekat untuk Keterbacaan -->
      <linearGradient id="bottomShadow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0" />
        <stop offset="40%" stop-color="#000000" stop-opacity="0.5" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0.95" />
      </linearGradient>
    </defs>

    <style>
      .sp-title { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; fill: #FFFFFF; font-weight: 700; filter: drop-shadow(0px 2px 6px rgba(0,0,0,0.9)); }
      .sp-artist { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; fill: #B3B3B3; font-weight: 500; filter: drop-shadow(0px 2px 6px rgba(0,0,0,0.9)); }
      .sp-time { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; fill: #B3B3B3; font-weight: 400; filter: drop-shadow(0px 1px 3px rgba(0,0,0,0.8)); }
      .sp-top { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; fill: #FFFFFF; font-weight: 600; letter-spacing: 1.5px; filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.8)); }
    </style>

    <!-- Shadow Gradient Bawah -->
    <rect x="0" y="${height - shadowHeight}" width="${width}" height="${shadowHeight}" fill="url(#bottomShadow)" />

    <!-- TOP BAR (PLAYING FROM PLAYLIST) -->
    <g transform="translate(${Math.round(40 * scale)}, ${topY})">
      <!-- Arrow Left -->
      <path d="M 0 0 L ${Math.round(10 * scale)} -${Math.round(8 * scale)} L ${Math.round(10 * scale)} ${Math.round(8 * scale)} Z" fill="#FFFFFF"/>
      
      <!-- Teks Tengah -->
      <text x="${Math.round((width - 80 * scale) / 2)}" y="${Math.round(4 * scale)}" class="sp-top" font-size="${Math.round(14 * scale)}" text-anchor="middle">PLAYING FROM PLAYLIST</text>
    </g>

    <!-- CONTAINER CONTROLS & INFO (BOTTOM) -->
    <g transform="translate(${Math.round(40 * scale)}, ${bottomY})">
      
      <!-- JUDUL LAGU & ARTIS + HEART -->
      <g transform="translate(0, -${Math.round(135 * scale)})">
        <text x="0" y="0" class="sp-title" font-size="${fontTitle}">${title}</text>
        <text x="0" y="${Math.round(32 * scale)}" class="sp-artist" font-size="${fontArtist}">${artist}</text>
        
        <!-- GREEN HEART ICON -->
        <g transform="translate(${width - Math.round(110 * scale)}, -${Math.round(15 * scale)})">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#1DB954" transform="scale(${scale * 1.4})" />
        </g>
      </g>

      <!-- PROGRESS BAR SPOTIFY -->
      <g transform="translate(0, -${Math.round(70 * scale)})">
        <!-- BAR BACKGROUND -->
        <rect x="0" y="0" width="${width - Math.round(80 * scale)}" height="${Math.round(4 * scale)}" rx="${Math.round(2 * scale)}" fill="#535353" />
        <!-- BAR PROGRESS (Terisi 35%) -->
        <rect x="0" y="0" width="${Math.round((width - 80 * scale) * 0.35)}" height="${Math.round(4 * scale)}" rx="${Math.round(2 * scale)}" fill="#FFFFFF" />
        <circle cx="${Math.round((width - 80 * scale) * 0.35)}" cy="${Math.round(2 * scale)}" r="${Math.round(5 * scale)}" fill="#FFFFFF" />

        <!-- TIME INDICATORS -->
        <text x="0" y="${Math.round(20 * scale)}" class="sp-time" font-size="${fontTime}">1:24</text>
        <text x="${width - Math.round(80 * scale)}" y="${Math.round(20 * scale)}" class="sp-time" font-size="${fontTime}" text-anchor="end">-2:15</text>
      </g>

      <!-- PLAYER BUTTONS -->
      <g transform="translate(${Math.round((width - 80 * scale) / 2)}, 0)">
        <!-- SHUFFLE -->
        <path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.45 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" fill="#1DB954" transform="translate(-${Math.round(150 * scale)}, -${Math.round(14 * scale)}) scale(${scale * 1.1})" />

        <!-- PREVIOUS -->
        <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" fill="#FFFFFF" transform="translate(-${Math.round(75 * scale)}, -${Math.round(16 * scale)}) scale(${scale * 1.25})" />

        <!-- PLAY BUTTON (WHITE CIRCLE) -->
        <circle cx="0" cy="0" r="${Math.round(26 * scale)}" fill="#FFFFFF" />
        <path d="M-5 -9 L9 0 L-5 9 Z" fill="#000000" transform="scale(${scale * 0.9})" />

        <!-- NEXT -->
        <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" fill="#FFFFFF" transform="translate(${Math.round(45 * scale)}, -${Math.round(16 * scale)}) scale(${scale * 1.25})" />

        <!-- REPEAT -->
        <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" fill="#B3B3B3" transform="translate(${Math.round(120 * scale)}, -${Math.round(14 * scale)}) scale(${scale * 1.1})" />
      </g>

    </g>
  </svg>
  `);
}
const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pfx = usedPrefix || '.'
  const cmd = (command || 'spotifyvid').toLowerCase()
  const buffer = await getVideoBuffer(m)
  if (!buffer) return m.reply('Reply/kirim video dengan caption `' + pfx + cmd + ' Judul Lagu | Nama Artis`')
  const textInput = (args || []).join(' ')
  let title = 'Aesthetic Vibe'
  let artist = 'Unknown Artist'
  if (textInput.includes('|')) {
    const parts = textInput.split('|')
    title = parts[0].trim() || title
    artist = parts[1].trim() || artist
  } else if (textInput.trim().length > 0) {
    title = textInput.trim()
  }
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
    const svgOverlay = generateSpotifyUI(meta.width, meta.height, title, artist)
    const { out } = await overlayVideo(buffer, svgOverlay)
    await sock.sendMessage(m.chat, { video: out, mimetype: 'video/mp4', caption: '🎧 *Spotify Music Player Video*\n📌 *Judul:* ' + title + '\n👤 *Artis:* ' + artist }, { quoted: m })
    await react(conn, m, '✅')
  } catch (e) {
    console.error('[spotifyvid]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal memproses video: ' + (e.message || e))
  }
}
handler.help = ['spotivid Judul Lagu | Nama Artis']
handler.tags = ['tools']
handler.command = ['spotifyvid', 'fakeplay', 'spotivid', 'sptf', 'fay', 'sptv']
handler.limit = true
module.exports = handler
