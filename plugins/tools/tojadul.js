// plugins/tools/tojadul.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/aurora/plugins/tools/tojadul.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: tojadul, jadul, burikjadul, oldvhs, vintage
// Adaptasi: handler xorizn (m.react/m.prefix) -> handler CJS target; applyJadulEffect
// disalin verbatim kecuali `encode()` di-await eksplisit (di build @napi-rs/canvas ini
// encode() mengembalikan Promise, bukan Buffer sync).
'use strict'

const { createCanvas, loadImage } = require('@napi-rs/canvas')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}
// Sisi terpendek target buat pass downscale. Makin kecil angkanya, makin burik/pecah hasilnya.
const TARGET_RES = 180
// Kekuatan blur (px) yang di-blend di atas hasil burik.
const BLUR_PX = 10
// Seberapa dominan blur itu di-blend ke hasil akhir (0-1).
const BLUR_ALPHA = 0.75
// Kualitas JPEG output — makin rendah, makin nambah artifact blocky-nya juga.
const JPEG_QUALITY = 60

async function applyJadulEffect(buffer) {
    const img = await loadImage(buffer)

    const scale = TARGET_RES / Math.min(img.width, img.height)
    const smallW = Math.round(img.width * scale)
    const smallH = Math.round(img.height * scale)

    // Pass 1: downscale ke resolusi kecil pakai smoothing biasa
    const smallCanvas = createCanvas(smallW, smallH)
    const smallCtx = smallCanvas.getContext('2d')
    smallCtx.imageSmoothingEnabled = true
    smallCtx.drawImage(img, 0, 0, smallW, smallH)

    // Pass 2: scale balik ke ukuran asli TANPA smoothing -> blocky/pecah
    const outCanvas = createCanvas(img.width, img.height)
    const outCtx = outCanvas.getContext('2d')
    outCtx.imageSmoothingEnabled = false
    outCtx.drawImage(smallCanvas, 0, 0, img.width, img.height)

    // Pass 3: blur ringan, di-blend biar kekuatannya bisa dikalibrasi
    const blurCanvas = createCanvas(img.width, img.height)
    const blurCtx = blurCanvas.getContext('2d')
    try {
        blurCtx.filter = `blur(${BLUR_PX}px)`
    } catch (e) {
        // skip kalau ctx.filter gak didukung di build @napi-rs/canvas ini
    }
    blurCtx.drawImage(outCanvas, 0, 0)

    outCtx.globalAlpha = BLUR_ALPHA
    outCtx.drawImage(blurCanvas, 0, 0)
    outCtx.globalAlpha = 1

    return await outCanvas.encode('jpeg', JPEG_QUALITY)
}
const handler = async (m, { conn, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/image/.test(mime)) {
    return m.reply('Kirim atau reply foto dulu dengan `' + (usedPrefix || '.') + (command || 'tojadul') + '` — fotomu diubah jadi burik ala rekaman jadul.')
  }
  await react(conn, m, '🕕')
  try {
    let buffer = null
    if (typeof q.download === 'function') buffer = await q.download().catch(() => null)
    if (!buffer && q !== m && typeof m.download === 'function') buffer = await m.download().catch(() => null)
    if (!buffer) { await react(conn, m, '❌'); return m.reply('Gagal mengunduh gambar.') }
    const resultBuffer = await applyJadulEffect(buffer)
    await react(conn, m, '✅')
    return sock.sendMessage(m.chat, { image: resultBuffer, caption: 'Nih hasilnya, burik-burik jadul~' }, { quoted: m })
  } catch (e) {
    console.error('[tojadul]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal: ' + (e.message || e))
  }
}
handler.help = ['tojadul (reply gambar)']
handler.tags = ['tools']
handler.command = ['tojadul', 'jadul', 'burikjadul', 'oldvhs', 'vintage', 'toj', 'bur', 'vin']
handler.limit = true
module.exports = handler
