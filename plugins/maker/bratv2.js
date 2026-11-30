// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/maker/bratv2.js -> plugins/maker/bratv2.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch B 2026-11-29] plugins-foreign/xorizn-bot/src/plugins/extra/maker/bratv2.js — Port xorizn-bot src/plugins/extra/maker/bratv2.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient):
// - API kyzz (api.kyzzz.xyz) mengembalikan 401 tanpa key ("API key wajib diisi",
//   terverifikasi dari VPS 2026-11-29) dan xorizn tidak punya key -> render LOKAL
//   via lib/bratvid.cjs makeBratImage (tema white); kirim sebagai stiker via
//   wa-sticker-formatter + raw sock. Tampilan setara brat v2 (3 baris).

const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { makeBratImage } = require('../../lib/bratvid.cjs')
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const input = text || m.quoted?.text || ''
  if (!input.trim()) {
    return m.reply(
      `Format penggunaan:\n*${usedPrefix + command} <teks1 | teks2 | teks3>*\n\n` +
      `Contoh:\n*${usedPrefix + command} Baris Satu | Baris Dua | Baris Tiga*`
    )
  }
  await m.reply('Sedang membuat sticker brat white...')
  try {
    const parts = input.split('|').map(s => s.trim()).filter(Boolean)
    const png = await makeBratImage({ text: parts.join(' ') || input.trim(), theme: 'white' })
    const stickerBuffer = await new Sticker(png, { pack: global.packname || 'xorizn-bot', author: global.author || 'xorizn-bot', type: StickerTypes.FULL, quality: 80 }).toBuffer()
    await rawSock(conn).sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m })
  } catch (e) {
    return m.reply(`Gagal membuat brat white:\n${e.message || e}`)
  }
}

handler.command = ['bratv2']
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

module.exports = handler;
