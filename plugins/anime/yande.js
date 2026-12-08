// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 14 Batch D 2026-11-29] yande — RYO-YAMADA-MD plugins/anime/yande.js; DIPAKSA rating:safe (booru tanpa filter bisa mengembalikan konten eksplisit — batch ini tanpa NSFW baru); nativeFlow/footer RYO dihapus (bukan field Baileys 7); yande.re/post.json HTTP 200 dari VPS; handler.premium=true dipertahankan dari sumber.
/*
 * Fitur  : Yande Wallpaper
 * Base   : yande.re
 * Author : Hilman
 */

const axios = require('axios')

const API = 'https://yande.re/post.json'

async function randomYande() {
  const { data } = await axios.get(API, {
    params: {
      tags: 'order:random rating:safe',
      limit: 1
    }
  })
  return data[0]
}

async function searchYande(tags) {
  if (!/rating:/i.test(tags)) tags += ' rating:safe'
  const { data } = await axios.get(API, {
    params: { tags, limit: 5 }
  })
  return (data || []).filter(img => img.rating === 's')
}

async function getById(id) {
  const { data } = await axios.get(API, {
    params: { tags: `id:${id}` }
  })
  const img = data[0]
  if (img && img.rating !== 's') return null
  return img
}

async function sendImage(conn, m, img) {
  await conn.sendMessage(m.chat, {
    image: { url: img.file_url },
    caption:
`Size : ${img.width}x${img.height}
Rating : ${img.rating}
ID : ${img.id}`
  }, { quoted: m })
}

let handler = async (m, { conn, args }) => {
  try {

    if (!args[0] || args[0] === 'random') {
      const img = await randomYande()
      if (!img) return m.reply('Tidak ditemukan')
      return sendImage(conn, m, img)
    }

    if (args[0] === 'id') {
      if (!args[1]) return m.reply('Masukkan ID')
      const img = await getById(args[1])
      if (!img) return m.reply('Tidak ditemukan / bukan gambar aman (rating safe saja).')
      return sendImage(conn, m, img)
    }

    const query = args.join('_')
    m.reply('Mencari wallpaper...')

    const results = await searchYande(query)
    if (!results.length) return m.reply('Tidak ditemukan')

    for (let img of results) {
      await sendImage(conn, m, img)
    }

  } catch (e) {
    console.log(e)
    m.reply('Gagal mengambil wallpaper')
  }
}

handler.command = /^yande$/i
handler.help = ['yande']
handler.tags = ['anime']
handler.premium = true

module.exports = handler