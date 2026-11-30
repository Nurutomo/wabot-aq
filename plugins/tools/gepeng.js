// plugins/tools/gepeng.js — Port xorizn-bot gepeng.js (ISC).
// Perintah: gepeng, geoghast, peng. Kompres tinggi gambar jadi 50% (gepeng).
// Adaptasi target (jimp 1.7.0):
// - require jimp -> { Jimp }; resize(w,h) -> resize({w,h});
//   getBufferAsync(Jimp.MIME_PNG) -> getBuffer('image/png').
// - m.isImage / m.quoted.isMedia (tidak ada di smsg) -> cek mimetype;
//   m.react -> helper raw sock; sock.sendMessage gambar -> conn.sendFile.
// - BUG SUMBER DIPERBAIKI: caption "Ukuran asli" dulu memakai bitmap
//   SETELAH resize (jadi menampilkan ukuran baru); kini dimensi asli
//   disimpan sebelum resize.
// - Branding 'xorizn-bot Idol' dihapus.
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
      '📌 *Gepeng Image*\n\n' +
      '> Reply gambar dengan command:\n' +
      `> \`${usedPrefix}gepeng\` - Bot akan mengubah gambar menjadi gepeng (height dikompres)`
    )
  }

  await react(conn, m, '🕕')

  let buffer
  try {
    if (m.quoted && typeof m.quoted.download === 'function') {
      buffer = await m.quoted.download()
    } else if (typeof m.download === 'function') {
      buffer = await m.download()
    } else {
      throw new Error('Gagal download gambar')
    }
  } catch (e) {
    await react(conn, m, '❌')
    return m.reply(`❌ *Error*\n\n> ${e.message}`)
  }

  try {
    const image = await Jimp.read(buffer)
    const oldWidth = image.width
    const oldHeight = image.height
    const newHeight = Math.floor(oldHeight * 0.5)
    image.resize({ w: oldWidth, h: newHeight })
    const outBuffer = await image.getBuffer('image/png')

    const caption =
      '╭━─❖「 🖼️ GEPENG IMAGE 」❖─━╮\n' +
      `┃ 📝 Dari: ${m.quoted?.msg?.fileName || 'gambar'}\n` +
      `┃ 📏 Ukuran asli: ${oldWidth}x${oldHeight}\n` +
      `┃ 📏 Ukuran gepeng: ${oldWidth}x${newHeight}\n` +
      '╰─❖ Selamat menikmati hasil gepeng! ❖─╯'

    await react(conn, m, '✨')
    await conn.sendFile(m.chat, outBuffer, 'gepeng.png', caption, m)
  } catch (e) {
    console.error('[GEPENG]', e)
    await react(conn, m, '❌')
    return m.reply('❌ *Error*\n\n> Gagal memproses gambar')
  }
}

handler.help = ['gepeng (reply gambar)']
handler.tags = ['tools']
handler.command = ['gepeng', 'geoghast', 'peng', 'geo']
handler.limit = true

module.exports = handler
