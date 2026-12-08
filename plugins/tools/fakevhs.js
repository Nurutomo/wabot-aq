// plugins/tools/fakevhs.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/zenith/plugins/tools/fakevhs.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: fakevhs, vhscam, retrovhs, handycam
// Adaptasi: handler xorizn (m.isQuoted/targetMsg.message/viewOnce) -> handler CJS target
// (bot sudah unwrap viewOnce di normalize); generator SVG disalin verbatim.
'use strict'
const sharp = require('sharp')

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
function getRetroDateAndTimeString() {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const now = new Date();
  const month = months[now.getMonth()];
  const day = String(now.getDate()).padStart(2, '0');
  
  let hours = now.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const minutes = String(now.getMinutes()).padStart(2, '0');

  return {
    dateStr: `${month}. ${day} 1998`,
    timeStr: `${ampm} ${String(hours).padStart(2, '0')}:${minutes}`
  };
}
function generateVHSOverlay(width, height) {
  const baseScale = Math.min(width, height) / 1000;
  const { dateStr, timeStr } = getRetroDateAndTimeString();

  const fontMain = Math.round(32 * baseScale);
  const fontSub = Math.round(24 * baseScale);

  const topY = Math.round(60 * baseScale);
  const bottomY = Math.round(height - (60 * baseScale));

  // Scanlines kaset pita
  let scanlines = '';
  const step = Math.max(3, Math.round(5 * baseScale));
  for (let y = 0; y < height; y += step) {
    scanlines += `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="#000000" stroke-width="1" opacity="0.15"/>`;
  }

  // Noise static kaset (Glitch pita bawah)
  let staticGlitch = '';
  const glitchY = height - Math.round(45 * baseScale);
  for (let i = 0; i < 45; i++) {
    const rx = Math.floor(Math.random() * width);
    const rw = Math.floor(Math.random() * (width * 0.25)) + 10;
    const rh = Math.floor(Math.random() * (8 * baseScale)) + 1;
    const ry = glitchY + Math.floor(Math.random() * (35 * baseScale));
    const op = (Math.random() * 0.35 + 0.1).toFixed(2);
    staticGlitch += `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="#FFFFFF" opacity="${op}" />`;
  }

  return Buffer.from(`
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <style>
      .vhs-text {
        font-family: 'Courier New', Courier, monospace, sans-serif;
        font-weight: bold;
        fill: #00FF66;
        letter-spacing: 2px;
        filter: drop-shadow(2px 2px 2px rgba(0,0,0,0.8));
      }
      .vhs-white {
        font-family: 'Courier New', Courier, monospace, sans-serif;
        font-weight: bold;
        fill: #FFFFFF;
        letter-spacing: 2px;
        filter: drop-shadow(2px 2px 2px rgba(0,0,0,0.8));
      }
    </style>

    <!-- SCANLINES / GARIS KASET -->
    ${scanlines}

    <!-- VIGNETTE HALUS DI PINGGIRAN -->
    <rect x="0" y="0" width="${width}" height="${height}" fill="none" stroke="#000000" stroke-width="${Math.round(20 * baseScale)}" opacity="0.3"/>

    <!-- VHS BOTTOM GLITCH NOISE -->
    ${staticGlitch}

    <!-- TOP LEFT: PLAY & SP -->
    <text x="${Math.round(50 * baseScale)}" y="${topY}" class="vhs-text" font-size="${fontMain}">PLAY &#9654;</text>
    <text x="${Math.round(50 * baseScale)}" y="${topY + Math.round(40 * baseScale)}" class="vhs-text" font-size="${fontSub}">SP - 0:00:00</text>

    <!-- TOP RIGHT: BATTERY & REC -->
    <g transform="translate(${Math.round(width - (220 * baseScale))}, ${topY - Math.round(20 * baseScale)})">
      <!-- ICON BATERAI -->
      <rect x="0" y="-12" width="${Math.round(30 * baseScale)}" height="${Math.round(18 * baseScale)}" fill="none" stroke="#FFFFFF" stroke-width="2"/>
      <rect x="${Math.round(30 * baseScale)}" y="-6" width="3" height="6" fill="#FFFFFF"/>
      <rect x="3" y="-9" width="${Math.round(18 * baseScale)}" height="${Math.round(12 * baseScale)}" fill="#00FF66"/>

      <!-- REC RED DOT -->
      <circle cx="${Math.round(55 * baseScale)}" cy="-3" r="${Math.round(8 * baseScale)}" fill="#FF0000" />
      <text x="${Math.round(72 * baseScale)}" y="${Math.round(5 * baseScale)}" class="vhs-white" font-size="${fontMain}">REC</text>
    </g>

    <!-- BOTTOM LEFT: RETRO DATE & TIME REALTIME -->
    <text x="${Math.round(50 * baseScale)}" y="${bottomY - Math.round(35 * baseScale)}" class="vhs-white" font-size="${fontMain}">${dateStr}</text>
    <text x="${Math.round(50 * baseScale)}" y="${bottomY}" class="vhs-white" font-size="${fontMain}">${timeStr}</text>

    <!-- BOTTOM RIGHT: AUTO TRACKING -->
    <text x="${Math.round(width - (220 * baseScale))}" y="${bottomY}" class="vhs-text" font-size="${fontSub}">AUTO TRACKING</text>
  </svg>
  `);
}

const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pfx = usedPrefix || '.'
  const cmd = command || 'fakevhs'

  const buffer = await getImageBuffer(m)
  if (!buffer) return m.reply('Reply/kirim foto dengan caption `' + pfx + cmd + '`')
  await react(conn, m, '⏰')
  try {
    const image = sharp(buffer)
    const metadata = await image.metadata()
    const width = metadata.width || 1080
    const height = metadata.height || 1080
    const svgOverlay = generateVHSOverlay(width, height)
    const resultBuffer = await image.modulate({ saturation: 1.25, brightness: 1.02 }).composite([{ input: svgOverlay, top: 0, left: 0 }]).jpeg({ quality: 95 }).toBuffer()
    await sock.sendMessage(m.chat, { image: resultBuffer, caption: '📼 *VHS Camcorder 1998 Retro Photo*' }, { quoted: m })
    await react(conn, m, '✅')
  } catch (e) {
    console.error('[fakevhs]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal memproses foto: ' + (e.message || e))
  }
}
handler.help = ['fakevhs (reply gambar)']
handler.tags = ['tools']
handler.command = ['fakevhs', 'vhscam', 'retrovhs', 'handycam', 'fkv', 'retr', 'han']
handler.limit = true
module.exports = handler
