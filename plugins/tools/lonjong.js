// plugins/tools/lonjong.js — Port xorizn-bot lonjong.js (ISC).
// Perintah: lonjong, melar, stretch. Stretch vertikal gambar jadi 2x tinggi.
// Adaptasi target (jimp 1.7.0):
// - require jimp -> { Jimp }; resize(w,h) -> resize({w,h});
//   getBufferAsync(Jimp.MIME_PNG) -> getBuffer('image/png').
// - m.isImage / m.quoted.isMedia (tidak ada di smsg) -> cek mimetype/mtype;
//   m.react -> helper raw sock; sock.sendMessage gambar -> conn.sendFile.
// - Branding/persona 'Xorizn Idol' dihapus; teks dipertahankan seperlunya.
'use strict'

const { Jimp } = require('jimp')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { conn, usedPrefix }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || ''
  const isImage = /image/.test(mime) || (m.quoted && m.quoted.mtype === 'imageMessage') || m.mtype === 'imageMessage'

  if (!isImage) {
    return m.reply(
      '🎤 *Lonjong Image*\n\n' +
      'Hmm, mau diubah apa nih? 💫\n' +
      'Coba reply *gambar* dulu ya~\n\n' +
      '✨ Gunakan:\n' +
      `> \`${usedPrefix}lonjong\`\n\n` +
      'Nanti gambarnya jadi lebih *tinggi*~ ♡'
    )
  }

  await react(conn, m, '✨')

  let buffer
  try {
    if (m.quoted && typeof m.quoted.download === 'function') {
      buffer = await m.quoted.download()
    } else if (typeof m.download === 'function') {
      buffer = await m.download()
    } else {
      throw new Error('Tidak bisa mengambil gambarnya...')
    }
  } catch (e) {
    await react(conn, m, '❌')
    return m.reply(`💔 *Gagal ambil gambar...*\n\n> ${e.message}`)
  }

  try {
    const image = await Jimp.read(buffer)
    const oldWidth = image.width
    const oldHeight = image.height
    const newHeight = Math.floor(oldHeight * 2)
    image.resize({ w: oldWidth, h: newHeight })
    const outBuffer = await image.getBuffer('image/png')

    const caption =
      '╭━━━〔 🌟 LONJONG IMAGE 〕━━━╮\n' +
      '┃ 📸 Status: *Berhasil~*\n' +
      '┃\n' +
      `┃ 📏 Tinggi Asli : ${oldHeight}px\n` +
      `┃ 📏 Tinggi Baru : ${newHeight}px\n` +
      '╰━━━━━━━━━━━━━━━━━━━━━━━╯'

    await react(conn, m, '💖')
    await conn.sendFile(m.chat, outBuffer, 'lonjong.png', caption, m)
  } catch (e) {
    console.error('[LONJONG]', e)
    await react(conn, m, '❌')
    return m.reply('💔 *Oops... terjadi kesalahan*\n\nSepertinya transformasinya gagal 😣\nCoba lagi ya?')
  }
}

handler.help = ['lonjong (reply gambar)']
handler.tags = ['tools']
handler.command = ['lonjong', 'melar', 'stretch', 'lon', 'stre']
handler.limit = true

module.exports = handler
