// plugins/tools/hd5.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/zenith/plugins/tools/hd5.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: hd5, upscale5, hdlocal
// Adaptasi: handler xorizn (m.react/m.prefix/checkImageMedia) -> handler CJS target;
// processHDLocal (sharp lanczos3 3x + sharpen) disalin verbatim. Lokal, tanpa API luar.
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
async function processHDLocal(imageBuffer) {
  try {
    const metadata = await sharp(imageBuffer).metadata();
    
    // Hitung resolusi baru (perbesar 3x lipat)
    const newWidth = Math.round((metadata.width || 1000) * 3);
    const newHeight = Math.round((metadata.height || 1000) * 3);

    // Filter peningkatan kualitas gambar
    const enhancedBuffer = await sharp(imageBuffer)
      .resize(newWidth, newHeight, {
        kernel: sharp.kernel.lanczos3, // Algoritma resize paling tajam
        fit: 'fill'
      })
      .sharpen({
        sigma: 1.5,
        m1: 1.0,
        m2: 2.0
      })
      .modulate({
        brightness: 1.02,
        saturation: 1.05
      })
      .jpeg({ quality: 95 })
      .toBuffer();

    return enhancedBuffer;
  } catch (error) {
    throw new Error('Gagal memproses gambar secara lokal: ' + error.message);
  }
}
const handler = async (m, { conn, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const buffer = await getImageBuffer(m)
  if (!buffer) return m.reply('Kirim atau balas gambar/dokumen foto dengan `' + (usedPrefix || '.') + (command || 'hd5') + '`')
  await react(conn, m, '⏳')
  try {
    const resultBuffer = await processHDLocal(buffer)
    await sock.sendMessage(m.chat, { image: resultBuffer, caption: '✨ *H D 5 - L O C A L  E N G I N E*\n\nGambar berhasil diperjelas & dinaikkan resolusinya 3x.' }, { quoted: m })
    await react(conn, m, '✅')
  } catch (e) {
    console.error('[hd5]', e.message)
    await react(conn, m, '❌')
    return m.reply('Proses HD5 gagal: ' + (e.message || e))
  }
}
handler.help = ['hd5 (reply gambar)']
handler.tags = ['tools']
handler.command = ['hd5', 'upscale5', 'hdlocal', 'psc', 'hdl']
handler.limit = true
module.exports = handler
