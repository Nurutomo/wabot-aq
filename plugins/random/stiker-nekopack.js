// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md. */
// Perintah yang dihapus: lewd, gasm (NSFW); hug, pat (random/hug.js); neko (tools/neko.js); waifu (tools/waifu.js); feed (rpg/feed.js); wallpaper (tools/wallq.js); avatar (rtxzy/group-ava.js).
const fetch = require('node-fetch')
// Pakai pembuat stiker bawaan target (lib/sticker.js, ffmpeg/ImageMagick lokal).
// Dipanggil sebagai method (stickerLib.sticker) karena fungsinya memakai this.support.
const stickerLib = require('../../lib/sticker.js')

let handler = async (m, { conn, command }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = {
    'fg': 'fox_girl',
    // [Audit bentrok 2026-12-04] cuddle/slap/kiss versi roleplay ada di
    // plugins/roleplay/, jadi versi stiker nekos.life dipanggil dengan awalan 'sticker'.
    'stickercuddle': 'cuddle', 'stickerslap': 'slap', 'stickerkiss': 'kiss'
  };
  command = _ALIASMAP[command] || command;
  
  let available = [
    'smug', 'woof', '8ball', 'goose', 'cuddle', 'slap',
    'v3', 'gecg', 'fox_girl', 'lizard',
    'meow', 'kiss', 'tickle', 'spank', 'ngif'
  ]

  if (!available.includes(command)) return m.reply('Kategori tidak tersedia.')

  try {
    let res = await fetch(`https://nekos.life/api/v2/img/${command}`)
    if (!res.ok) throw 'Gagal ambil gambar.'
    let data = await res.json()
    let url = data.url

    // sticker(img, url, packname, author)
    let buffer = await stickerLib.sticker(false, url, 'wabot-aq', 'Azaelve')
    if (!buffer) throw 'Gagal membuat stiker.'

    await conn.sendFile(m.chat, buffer, 'sticker.webp', '', m)
  } catch (e) {
    console.error(e)
    m.reply(typeof e === 'string' ? e : 'Terjadi kesalahan saat membuat stiker')
  }
}

handler.command = /^(smug|woof|8ball|goose|v3|gecg|fox_girl|lizard|meow|tickle|spank|ngif|fg|stickercuddle|stickerslap|stickerkiss)$/i
handler.tags = ['random']
handler.help = ['smug', 'woof', '8ball', 'goose', 'cuddle', 'slap', 'v3', 'gecg', 'fox_girl', 'lizard', 'meow', 'kiss', 'tickle', 'spank', 'ngif']

module.exports = handler