// plugins/tools/toimg.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/lumen/plugins/tools/tools-toimg.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: sticker2img, stikertoimg
// Adaptasi: handler lumen (conn.sendMessage, tmp file di disk) -> handler CJS target;
// konversi WebP->PNG langsung dari buffer (tanpa file temp).
// KONFLIK DIPANGKAS: `toimg` sudah dipakai plugin lokal — hanya sticker2img/stikertoimg yang hidup.
'use strict'

const sharp = require('sharp')
const handler = async (m, { conn, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/webp/.test(mime)) {
    return m.reply('✨ *TOIMAGE*\nReply sticker untuk dikonversi menjadi gambar.\n\nContoh: ' + (usedPrefix || '.') + (command || 'sticker2img'))
  }
  try {
    let buffer = null
    if (typeof q.download === 'function') buffer = await q.download().catch(() => null)
    if (!buffer && q !== m && typeof m.download === 'function') buffer = await m.download().catch(() => null)
    if (!buffer) return m.reply('Gagal mengunduh sticker.')
    const imgBuffer = await sharp(buffer, { failOn: 'none' }).png().toBuffer()
    await sock.sendMessage(m.chat, { image: imgBuffer, caption: '✨ Sticker berhasil dikonversi menjadi gambar' }, { quoted: m })
  } catch (e) {
    console.error('[toimg]', e.message)
    return m.reply('Gagal mengubah sticker menjadi gambar.')
  }
}
handler.help = ['sticker2img <reply sticker>']
handler.tags = ['tools']
handler.command = ['sticker2img', 'stikertoimg', 'stg', 'stkr']
handler.limit = true
module.exports = handler
