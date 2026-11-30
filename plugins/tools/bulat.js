// plugins/tools/bulat.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/bulat.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: bulat, circle, fotobulat
// Adaptasi: runtime xorizn (getMedia + run) -> handler CJS target; unduh via
// quoted.download()/m.download(); kirim sebagai dokumen PNG (transparan dipertahankan).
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

const handler = async (m, { conn, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const media = await getImageBuffer(m)
  if (!media) return m.reply('Reply gambar dengan caption `' + (usedPrefix || '.') + (command || 'bulat') + '`')
  try {
    const S = 800
    const mask = Buffer.from('<svg width="' + S + '" height="' + S + '"><circle cx="' + (S / 2) + '" cy="' + (S / 2) + '" r="' + (S / 2) + '" fill="#fff"/></svg>')
    const out = await sharp(media, { failOn: 'none' }).rotate().resize(S, S, { fit: 'cover' }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
    await sock.sendMessage(m.chat, { document: out, mimetype: 'image/png', fileName: 'bulat.png' }, { quoted: m })
  } catch (e) {
    console.log('[bulat]', e.message)
    return m.reply('Gagal memproses gambar.')
  }
}
handler.help = ['bulat (reply gambar)']
handler.tags = ['tools']
handler.command = ['bulat', 'circle', 'fotobulat', 'fot']
handler.limit = true
module.exports = handler
