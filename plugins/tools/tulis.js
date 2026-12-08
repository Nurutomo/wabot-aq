// plugins/tools/tulis.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/nimbus/plugins/tools/nulis.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: tulis, write
// Adaptasi: aset xorizn (getAssetBuffer xorizn-kertas/xorizn-font, saluranCtx,
// sock.sendMedia) -> aset lokal bot: src/kertas/magernulis1.jpg + src/font/Zahraaa.ttf
// (sudah ada di repo, dipakai plugin nulis.js lokal); canvas @napi-rs/canvas dengan
// encode() di-await (Promise di build ini) dan GlobalFonts.register dari buffer.
// KONFLIK DIPANGKAS: `nulis` sudah dipakai plugins/tools/nulis.js lokal (ImageMagick)
// — entri ini hidup sebagai `tulis`/`write` dengan template kertas yang sama.
'use strict'

const fs = require('fs')
const path = require('path')
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}
function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let currentLine = "";
  for (const word of words) {
    const testLine = currentLine + (currentLine ? " " : "") + word;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}
let fontRegistered = false
const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const input = (text || '').trim()
  if (!input) {
    return m.reply('⚠️ *CARA PAKAI*\n\n`' + (usedPrefix || '.') + (command || 'tulis') + ' <teks>`\n\nContoh:\n`' + (usedPrefix || '.') + (command || 'tulis') + ' Aku cinta kamu selamanya`')
  }
  if (input.length > 500) return m.reply('Teks terlalu panjang. Maksimal 500 karakter.')
  const kertasPath = path.join(__dirname, '..', '..', 'src', 'kertas', 'magernulis1.jpg')
  const fontPath = path.join(__dirname, '..', '..', 'src', 'font', 'Zahraaa.ttf')
  if (!fs.existsSync(kertasPath) || !fs.existsSync(fontPath)) {
    return m.reply('Template kertas/font tidak ditemukan di bot (src/kertas/magernulis1.jpg / src/font/Zahraaa.ttf).')
  }
  await react(conn, m, '🕕')
  await m.reply('🕕 *MEMPROSES...*\n\nMembuat tulisan tangan...')
  try {
    if (!fontRegistered) {
      try { GlobalFonts.register(fs.readFileSync(fontPath), 'Zahraaa') } catch (e) { console.error('[tulis] gagal load font:', e.message) }
      fontRegistered = true
    }
    const bgImage = await loadImage(fs.readFileSync(kertasPath))
    const canvas = createCanvas(bgImage.width, bgImage.height)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bgImage, 0, 0)
    const now = new Date()
    const tgl = now.toLocaleDateString('id-ID')
    const hari = now.toLocaleDateString('id-ID', { weekday: 'long' })
    ctx.font = '20px Zahraaa, Arial'
    ctx.fillStyle = '#1a1a2e'
    ctx.fillText(hari, 806, 78)
    ctx.font = '18px Zahraaa, Arial'
    ctx.fillText(tgl, 806, 102)
    ctx.font = '20px Zahraaa, Arial'
    const maxWidth = 600
    const lineHeight = 28
    const startX = 344
    const startY = 142
    const lines = wrapText(ctx, input, maxWidth)
    lines.forEach((line, i) => { ctx.fillText(line, startX, startY + i * lineHeight) })
    const buffer = await canvas.encode('jpeg', 90)
    await react(conn, m, '✅')
    await sock.sendMessage(m.chat, { image: buffer, caption: '✅ *TULISAN TANGAN*\n\nHati-hati ketahuan!' }, { quoted: m })
  } catch (e) {
    console.error('[tulis]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal membuat tulisan: ' + (e.message || e))
  }
}
handler.help = ['tulis <teks>']
handler.tags = ['tools']
handler.command = ['tulis', 'write']
handler.limit = true
module.exports = handler
