// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/colongpp.js -> plugins/owner/colongpp.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/owner/colongpp.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Hapus impor config + xorizn-error (tidak ada di target); error dibalas teks.
// - m.mentions tidak ada di m target -> m.mentionedJid (normalisasi target).
// - m.reply(teks, {mentions}) SALAH di target (m.reply = teks, chatId, options)
//   -> m.reply(teks, m.chat, {mentions}).
// - sock.user?.id tidak ada di LegacyClient (user = {jid,...}) -> pakai
//   raw.user?.id || client.user?.jid; updateProfilePicture via LegacyClient
//   (ada) atau socket mentah.
// - m.react tidak ada di target -> m.react?.(...).
const _canvas = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: 'colongpp',
  alias: ['stealpp', 'malingpp', 'ambilpp', 'clng', 'stea', 'mali', 'amb'],
  category: 'owner',
  description: 'Ambil & pakai foto profil target sebagai PP bot',
  usage: '.colongpp (reply pesan target)',
  example: '.colongpp',
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 0,
  isEnabled: true
}

const FALLBACK_PP = 'https://telegra.ph/file/1ecdb5a0aee62ef17d7fc.jpg'
const PP_SIZE = 640

async function resizeForPP (buffer) {
  const { createCanvas, loadImage } = _canvas
  const img = await loadImage(buffer)
  const canvas = createCanvas(PP_SIZE, PP_SIZE)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, PP_SIZE, PP_SIZE)
  return canvas.toBuffer('image/jpeg')
}

async function handler (m, { sock, conn }) {
  const client = conn || sock
  const raw = (client && client.sock) || client
  const targetJid = m.quoted?.sender || m.mentionedJid?.[0]
  if (!targetJid) {
    return m.reply(
      '🕵️ *ᴄᴏʟᴏɴɢ ᴘᴘ*\n\n' +
        '> Reply pesan seseorang untuk mencuri PP-nya\n\n' +
        '*ᴄᴀʀᴀ:*\n' +
        `> Reply pesan target → \`${m.prefix}colongpp\``
    )
  }
  await m.react?.('🕵️')
  try {
    let ppBuffer
    let source = 'profil'
    try {
      const ppUrl = await client.profilePictureUrl(targetJid, 'image')
      const res = await axios.get(ppUrl, {
        responseType: 'arraybuffer',
        timeout: 15000
      })
      ppBuffer = Buffer.from(res.data)
    } catch {
      const res = await axios.get(FALLBACK_PP, {
        responseType: 'arraybuffer',
        timeout: 15000
      })
      ppBuffer = Buffer.from(res.data)
      source = 'default (target tidak punya PP)'
    }
    const processed = await resizeForPP(ppBuffer)
    const botJid = raw.user?.id || client.user?.jid || client.user?.id
    await client.updateProfilePicture(botJid, processed)
    const targetNumber = targetJid.split('@')[0]
    await m.react?.('✅')
    return m.reply(
      '✅ *ᴘᴘ ʙᴇʀʜᴀsɪʟ ᴅɪᴄᴏʟᴏɴɢ!*\n\n' +
        `> 🎯 Target: @${targetNumber}\n` +
        `> 📸 Sumber: ${source}`,
      m.chat,
      { mentions: [targetJid] }
    )
  } catch (err) {
    console.error('[ColongPP] Error:', err.message)
    await m.react?.('☢')
    return m.reply(`❌ Gagal colong PP: ${err.message || err}`)
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
