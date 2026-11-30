// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/convert/toimg.js -> plugins/convert/toimg.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch A 2026-11-29] Adaptasi xorizn-bot src/plugins/extra/convert/toimg.js (ISC).
// Command toimg DIPANGKAS: sudah dipakai plugins/sticker/toimg.js lokal (regex /^toimg$/i, dimuat lebih dulu). Yang hidup: toimage, topng. m.raw tidak ada di target -> m.
// Kontrak target wabot-aq v2.7.0 (Baileys 7 + LegacyClient): m.react /
// m.isImage / m.isVideo / sock.sendMedia / sendImageAsSticker /
// sendStickerPack / config repo asal TIDAK ada — diganti helper
// lib/stage16-helpers.js (react lewat socket mentah, kirim gambar/
// stiker lewat conn.sendMessage/sendFile, PP lewat getProfilePicture).

const sharp = require('sharp');

let handler = async (m, { sock, conn, usedPrefix, command }) => {
  const client = conn || sock
  const quoted = m.quoted || m
  const mime = quoted.mimetype || m.mimetype || ''

  if (!/webp/i.test(mime)) {
    return m.reply(`Balas (reply) stiker statis dengan command:\n${usedPrefix}${command}`)
  }

  let buffer
  try {
    buffer = typeof quoted.download === 'function' ? await quoted.download() : await m.download()
  } catch (e) {
    return m.reply(`Gagal mengunduh stiker: ${e.message || e}`)
  }

  if (!buffer || !Buffer.isBuffer(buffer)) {
    return m.reply('Buffer stiker tidak valid.')
  }

  try {
    const pngBuffer = await sharp(buffer).png().toBuffer()
    return await client.sendMessage(
      m.chat,
      {
        image: pngBuffer,
        caption: '✓ Konversi Stiker ke Gambar Sukses'
      },
      { quoted: m }
    )
  } catch (e) {
    return m.reply(`Gagal mengonversi stiker ke gambar: ${e.message || e}`)
  }
}

handler.command = ['toimage', 'topng', 'toi']
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

module.exports = handler;
