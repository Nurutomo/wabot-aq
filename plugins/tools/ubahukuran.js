// plugins/tools/ubahukuran.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/resize.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: ubahukuran
// Adaptasi: runtime xorizn (getMedia + run) -> handler CJS target.
// KONFLIK DIPANGKAS: `resize` sudah dipakai plugin lain (ada di universe Stage 15) —
// hanya `ubahukuran` yang hidup.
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
  const pfx = usedPrefix || '.'
  const cmd = command || 'ubahukuran'
  const mt = ((args && args[0]) || '').toLowerCase().match(/^(\d{1,4})(?:x(\d{1,4}))?$/)
  if (!mt) return m.reply('Reply gambar dengan caption `' + pfx + cmd + ' 800x600` (atau `' + pfx + cmd + ' 800`).')
  const w = Number(mt[1])
  const h = mt[2] ? Number(mt[2]) : null
  if (w < 16 || w > 4096 || (h && (h < 16 || h > 4096))) return m.reply('Ukuran harus antara 16 dan 4096 piksel.')
  const media = await getImageBuffer(m)
  if (!media) return m.reply('Kirim atau reply sebuah gambar.')
  try {
    const out = await sharp(media, { failOn: 'none' }).rotate().resize(w, h, { fit: h ? 'cover' : 'inside' }).jpeg({ quality: 90 }).toBuffer()
    await sock.sendMessage(m.chat, { image: out, caption: 'Ukuran: ' + w + (h ? 'x' + h : ' (lebar)') }, { quoted: m })
  } catch (e) {
    console.log('[ubahukuran]', e.message)
    return m.reply('Gagal memproses gambar.')
  }
}
handler.help = ['ubahukuran <lebar>x<tinggi>']
handler.tags = ['tools']
handler.command = ['ubahukuran', 'ub']
handler.limit = true
module.exports = handler
