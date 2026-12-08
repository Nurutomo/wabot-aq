// Adaptasi dari xorizn-bot (ISC)
// src/engine/aurora/plugins/sticker/slock.js untuk wabot-aq v2.7.0
// (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Mengubah stiker biasa menjadi avatar sticker (locked) dengan menulis ulang
// metadata EXIF webp (is-avatar-sticker dkk).
// Perubahan:
// - Kontrak engine aurora (`{ config, handler }`, `m.quoted.isSticker`,
//   `m.react`, `sock`) ditulis ulang ke kontrak target: handler CJS biasa,
//   cek stiker lewat `m.quoted.mtype === 'stickerMessage'` / mimetype webp
//   (lib/wa/normalize.js tidak punya `quoted.isSticker`), reaksi lewat raw
//   socket (pola plugins/group/upswgc.js).
// - Penulisan EXIF memakai helper target `lib/sticker-exif.js` (`addExif`,
//   sudah membungkus node-webpmux + header EXIF WhatsApp yang sama dengan
//   sumber) dengan field avatar-sticker sumber diteruskan lewat `extra`;
//   `sticker-pack-name`/`publisher` memakai `global.packname`/
//   `global.author` target bila ada.
// - Tanpa API, tanpa API key; `node-webpmux` sudah ada di package.json.
// Cek konflik 2026-11-29: `slock`, `stickerlock`, `anticolongsticker` BEBAS
// di plugins/ + plugins-foreign/.
const { addExif } = require('../../lib/sticker-exif')

const AVATAR_EXTRA = {
  'sticker-pack-id': 'whatsapp',
  'android-app-store-link': 'https://whatsapp.com',
  'ios-app-store-link': 'https://whatsapp.com/ios',
  'is-from-sticker-maker': 0,
  'is-avatar-sticker': 1,
  'avatar-sticker-template-id': 'whatsapp',
  'is-ai-sticker': 1,
  'is-avatar-country-sticker': 1,
  'is-avatar-instant-sticker': 1,
  'sticker-maker-source-type': 4,
  'is-avatar-social-sticker': 1,
  'avatar-sticker-style': 'whatsapp',
  'avatar-sticker-revision-id': '2026',
  'is-from-user-created-pack': 1,
  'origin-pack-id': 'whatsapp',
  'is-text-sticker': 1,
  'premium': 0
}

let handler = async (m, { conn, usedPrefix }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

  const q = m.quoted
  const isSticker = q && (q.mtype === 'stickerMessage' || /webp/.test(q.mimetype || ''))

  if (!q || !isSticker) {
    return m.reply(
      `╭┈┈⬡「 ⭐ *sᴛɪᴋᴇʀ ʟᴏᴄᴋ* 」\n` +
      `┃ Reply stiker yang mau di-lock jadi avatar sticker!\n` +
      `┃ Penggunaan: \`${usedPrefix}slock\`\n` +
      `╰┈┈┈┈┈┈⬡`
    )
  }

  try {
    const buffer = await q.download()
    const newBuffer = await addExif(
      buffer,
      global.packname || 'wabot-aq',
      global.author || '',
      ['😂', '🔥', '💀'],
      AVATAR_EXTRA
    )

    await sock.sendMessage(m.chat, { sticker: newBuffer }, { quoted: m })
    await react('✅')
  } catch (e) {
    console.error('[slock]', e)
    await react('❌')
    m.reply(
      `╭┈┈⬡「 📋 *ɪɴғᴏ* 」\n` +
      `┃ ❌ Gagal\n` +
      `┃ ${e.message}\n` +
      `╰┈┈┈┈┈┈⬡`
    )
  }
}

handler.help = ['slock (reply stiker)']
handler.tags = ['sticker']
handler.command = /^(slock|stickerlock|anticolongsticker|stc|ntcl)$/i
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.limit = false

module.exports = handler
