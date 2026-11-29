// [Stage 16 Batch B 2026-11-29] plugins-foreign/xorizn-bot/src/plugins/extra/maker/bratblack.js — Port xorizn-bot src/plugins/extra/maker/bratblack.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient):
// - API kyzz (api.kyzzz.xyz) mengembalikan 401 tanpa key ("API key wajib diisi",
//   terverifikasi dari VPS 2026-11-29) dan xorizn tidak punya key -> render LOKAL
//   via lib/bratvid.cjs makeBratImage (tema black); kirim sebagai stiker via
//   wa-sticker-formatter + raw sock. Tampilan setara brat hitam.
import { createRequire } from 'node:module'
import { Sticker, StickerTypes } from 'wa-sticker-formatter'
const require = createRequire(import.meta.url)
const { makeBratImage } = require('../../../../../../lib/bratvid.cjs')
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const input = text || m.quoted?.text || ''
  if (!input.trim()) {
    return m.reply(
      `Format penggunaan:\n*${usedPrefix + command} <teks>*\n\n` +
      `Contoh:\n*${usedPrefix + command} Halo Semuanya*`
    )
  }
  await m.reply('Sedang membuat sticker brat black...')
  try {
    const png = await makeBratImage({ text: input.trim(), theme: 'black' })
    const stickerBuffer = await new Sticker(png, { pack: global.packname || 'xorizn-bot', author: global.author || 'xorizn-bot', type: StickerTypes.FULL, quality: 80 }).toBuffer()
    await rawSock(conn).sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m })
  } catch (e) {
    return m.reply(`Gagal membuat brat black:\n${e.message || e}`)
  }
}

handler.command = ['bratblack', 'brak']
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

export default handler
