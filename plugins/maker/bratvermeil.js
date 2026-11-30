// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/maker/bratvermeil.js -> plugins/maker/bratvermeil.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch B 2026-11-29] plugins-foreign/xorizn-bot/src/plugins/extra/maker/bratvermeil.js — Port xorizn-bot src/plugins/extra/maker/bratvermeil.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient):
// - API kyzz (api.kyzzz.xyz) mengembalikan 401 tanpa key ("API key wajib diisi",
//   terverifikasi dari VPS 2026-11-29) dan xorizn tidak punya key -> render LOKAL
//   via lib/bratvid.cjs makeBratImage (tema vermeil); kirim sebagai stiker via
//   wa-sticker-formatter + raw sock. Tampilan setara brat vermeil (emas).

const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { makeBratImage } = require('../../lib/bratvid.cjs')
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const input = text || m.quoted?.text || ''
  if (!input.trim()) {
    return m.reply(
      `Format penggunaan:\n*${usedPrefix + command} <teks>*\n\n` +
      `Contoh:\n*${usedPrefix + command} Vermeil in Gold*`
    )
  }
  await m.reply('Sedang membuat sticker brat vermeil...')
  try {
    const png = await makeBratImage({ text: input.trim(), theme: 'vermeil' })
    const stickerBuffer = await new Sticker(png, { pack: global.packname || 'xorizn-bot', author: global.author || 'xorizn-bot', type: StickerTypes.FULL, quality: 80 }).toBuffer()
    await rawSock(conn).sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m })
  } catch (e) {
    return m.reply(`Gagal membuat brat vermeil:\n${e.message || e}`)
  }
}

handler.command = ['bratvermeil', 'bratvermail', 'bral']
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

module.exports = handler;
