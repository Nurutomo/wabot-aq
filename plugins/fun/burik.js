// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/fun/burik.js -> plugins/fun/burik.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/zenith/plugins/fun/burik.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Hapus impor config (tidak dipakai, tidak ada di target).
// - m.isQuoted/m.quoted.isImage/m.isImage tidak ada di m target -> pakai
//   mtype ('imageMessage') dari normalisasi target; m.quoted punya .mtype.
// - m.replyImage tidak ada di target -> conn.sendFile (LegacyClient).
const sharp = require('sharp');

const pluginConfig = {
  name: 'burik',
  alias: ['rusak', 'jelek'],
  category: 'fun',
  description: 'Membuat foto menjadi burik/rusak',
  usage: '.burik (reply foto)',
  example: '.burik (reply foto)',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true
}

async function handler (m, { sock, conn }) {
  const client = conn || sock
  try {
    const isQuotedImage = m.quoted && m.quoted.mtype === 'imageMessage'
    const isDirectImage = m.mtype === 'imageMessage'

    if (!isQuotedImage && !isDirectImage) {
      return await m.reply('❗ Reply atau kirim sebuah foto terlebih dahulu!')
    }

    await m.reply('⏳ Sedang memproses foto...')

    const target = isQuotedImage ? m.quoted : m
    const buffer = await target.download()
    if (!buffer) return await m.reply('❌ Gagal mengunduh foto!')

    const resultBuffer = await sharp(buffer)
      .resize({ width: 100, height: 100, fit: 'inside' })
      .jpeg({ quality: 15 })
      .toBuffer()
    await client.sendFile(m.chat, resultBuffer, 'burik.jpg', '📸 Foto burik berhasil dibuat!', m)
  } catch (error) {
    console.error('Burik Plugin Error:', error)
    await m.reply(`❌ *GAGAL*\n\n> ${error.message}`)
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
