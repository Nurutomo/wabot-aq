// plugins/tools/jadilokasi.js — Port games-wabot plugins/jadilokasi.js (GPL-3.0).
// Perintah: jadilokasi. Ubah foto/video jadi pesan lokasi (trik "image to maps").
// Adaptasi target:
// - MessageType + sendMessage gaya Baileys 3 (MessageType.location, sudah
//   tidak ada) -> kirim lokasi gaya Baileys 7 via raw sock:
//   { location: { degreesLatitude, degreesLongitude, jpegThumbnail } }.
// - Koordinat bawaan sumber dipertahankan (25.21465, 49.33476); caption
//   lelucon sumber ('DZX NGEBUG:V') dihapus — pesan lokasi tidak punya caption.
// - Unduh via quoted.download()/m.download().
'use strict'

const handler = async (m, { conn }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || ''
  if (/image|video/.test(mime)) {
    let img = null
    if (typeof q.download === 'function') img = await q.download().catch(() => null)
    if (!img) throw 'Foto/Sticker tidak ditemukan'
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, {
      location: {
        degreesLatitude: 25.21465,
        degreesLongitude: 49.33476,
        jpegThumbnail: img
      }
    }, { quoted: m })
  } else {
    return m.reply('Tag foto/videonya!!')
  }
}

handler.help = ['jadilokasi']
handler.tags = ['tools']
handler.command = /^(jadilokasi|jdl)$/i

module.exports = handler
