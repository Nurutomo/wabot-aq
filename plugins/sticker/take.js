// [Stage 15 Batch D 2026-11-29] take — REWRITE dari xorizn-bot src/plugins/sticker/take.js (ISC).
// Sumber berformat engine '{name, command, run}' + 'lib/utils' (getMedia) xorizn yang tidak
// ada di target; fungsi (reply stiker -> ganti pack & author) ditulis ulang ke kontrak target:
// - Unduh stiker: 'm.quoted.download()' target.
// - 'wa-sticker-formatter' (terinstall) untuk rebuild stiker; kirim via 'conn.sendFile'.
// - Alias 'wm' DIPANGKAS (bentrok plugins/sticker/wm.js); hanya 'take' yang dipakai.
'use strict'

const { Sticker, StickerTypes } = require('wa-sticker-formatter')

let handler = async (m, { conn, text, usedPrefix }) => {
  if (!m.quoted || m.quoted.mtype !== 'stickerMessage') {
    return m.reply(`Reply stiker dengan ${usedPrefix}take <pack>|<author>`)
  }

  const media = await m.quoted.download()
  if (!media || !media.length) {
    return m.reply('Gagal mengunduh stiker. Coba lagi.')
  }

  const [packRaw, ...rest] = (text || '').split('|')
  const pack = (packRaw || '').trim() || global.packname || 'wabot-aq'
  const author = rest.join('|').trim() || m.pushName || global.author || 'Nurutomo'

  const stiker = await new Sticker(media, { pack, author, type: StickerTypes.FULL, quality: 80 }).toBuffer()
  await conn.sendFile(m.chat, stiker, 'sticker.webp', '', m)
}

handler.help = ['take <pack>|<author>']
handler.tags = ['sticker']
handler.command = /^take$/i
handler.limit = true

module.exports = handler
