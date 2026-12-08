// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/owner/setpp.js -> plugins/owner/setpp.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/plugins/extra/owner/setpp.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Command 'setppbot' DIPANGKAS (dipakai RYO setppbot.js) dan 'setpp'
//   DIPANGKAS (dipakai plugins/group/setProfileGroup.js lokal).
//   Tersisa: setppfull, setpppanjang.
// - client.query + client.authState tidak ada di LegacyClient -> pakai socket
//   Baileys mentah (client.sock) bila ada untuk query IQ; botJid dari
//   raw.user?.id || client.user?.jid. Fallback tetap updateProfilePicture.
const sharp = require('sharp');

async function generateProfilePictureFull (mediaBuffer) {
  const meta = await sharp(mediaBuffer).metadata()
  const max = Math.max(meta.width || 720, meta.height || 720)
  const min = Math.min(meta.width || 720, meta.height || 720)

  const img = await sharp(mediaBuffer)
    .resize(max, max, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .jpeg({ quality: 90 })
    .toBuffer()

  const preview = await sharp(mediaBuffer)
    .resize(min, min, {
      fit: 'cover'
    })
    .jpeg({ quality: 75 })
    .toBuffer()

  return { img, preview }
}

let handler = async (m, { sock, conn, usedPrefix, command }) => {
  const client = conn || sock
  const raw = (client && client.sock) || client
  const quoted = m.quoted || m
  const mime = quoted.mimetype || m.mimetype || ''
  const isImage = /image/i.test(mime)

  if (!isImage) {
    return m.reply(`Kirim atau balas (reply) foto dengan command:\n${usedPrefix}${command}`)
  }

  let buffer
  try {
    buffer = typeof quoted.download === 'function' ? await quoted.download() : await m.download()
  } catch (e) {
    return m.reply(`Gagal mengunduh gambar: ${e.message || e}`)
  }

  if (!buffer || !Buffer.isBuffer(buffer)) {
    return m.reply('Buffer gambar tidak valid.')
  }

  try {
    const { img } = await generateProfilePictureFull(buffer)

    if (typeof raw.query !== 'function') throw new Error('socket mentah tidak menyediakan query IQ')
    await raw.query({
      tag: 'iq',
      attrs: {
        to: '@s.whatsapp.net',
        type: 'set',
        xmlns: 'w:profile:picture'
      },
      content: [
        {
          tag: 'picture',
          attrs: { type: 'image' },
          content: img
        }
      ]
    })

    return m.reply('✓ Sukses memperbarui Foto Profil Bot (Full Size / Panjang)!')
  } catch (e) {
    try {
      const botJid = raw.user?.id || client.user?.jid || client.user?.id
      await client.updateProfilePicture(botJid, buffer)
      return m.reply('✓ Sukses memperbarui Foto Profil Bot!')
    } catch (err) {
      return m.reply(`Gagal memperbarui Foto Profil Bot:\n${err.message || err}`)
    }
  }
}

handler.command = ['setppfull', 'setpppanjang']
handler.owner = true
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

module.exports = handler;
