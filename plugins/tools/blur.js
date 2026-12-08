// plugins/tools/blur.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: richbot plugins/convert/blur.js
// Lisensi sumber: ISC (richbot) — disalin dengan atribusi, hormati lisensi.
// Perintah: blur
// Adaptasi: handler config-style richbot (m.react, sock.downloadMediaMessage)
// -> handler CJS target; unduh via quoted.download()/m.download().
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

const handler = async (m, { conn, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const media = await getImageBuffer(m)
  if (!media) {
    return m.reply('🖼️ Kirim atau reply gambar dengan perintah *' + (usedPrefix || '.') + (command || 'blur') + ' [intensitas 1-50]*\nContoh: `' + (usedPrefix || '.') + (command || 'blur') + ' 15`')
  }
  const level = Math.min(50, Math.max(1, Number((args && args[0]) || 12) || 12))
  await react(conn, m, '⏳')
  try {
    const out = await sharp(media, { failOn: 'none' }).rotate().blur(level).jpeg({ quality: 90 }).toBuffer()
    await sock.sendMessage(m.chat, { image: out, caption: '🌫️ *Efek Blur Selesai* (Intensitas: ' + level + ')' }, { quoted: m })
    await react(conn, m, '✅')
  } catch (e) {
    await react(conn, m, '❌')
    return m.reply('❌ *Gagal memproses gambar:* ' + (e.message || e))
  }
}
handler.help = ['blur [intensitas 1-50]']
handler.tags = ['tools']
handler.command = ['blur']
handler.limit = true
module.exports = handler
