// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 14 Batch D 2026-11-29] PERBAIKAN SMOKE: import default cheerio -> namespace (cheerio 1.2.0 CJS tak menyediakan default export di ESM; require() loader gagal). animequotes — RYO-YAMADA-MD plugins/anime/animequotes.js; verbatim; otakotaku.com/quote/feed HTTP 200 dari VPS.
const axios = require('axios')
const cheerio = require('cheerio')

async function animequote() {
  try {
    const page = Math.floor(Math.random() * 184)
    const { data } = await axios.get('https://otakotaku.com/quote/feed/' + page)
    const $ = cheerio.load(data)

    const kotodamaLinks = $('div.kotodama-list').map((i, el) => {
      return $(el).find('a.kuroi').attr('href')
    }).get()

    const results = await Promise.all(kotodamaLinks.map(async (url) => {
      const { data: quote } = await axios.get(url)
      const $q = cheerio.load(quote)

      return {
        char: $q('.char-info .tebal a[href*="/character/"]').text().trim(),
        from_anime: $q('.char-info a[href*="/anime/"]').text().trim(),
        episode: $q('.char-info span.meta').text().trim().replace('- ', ''),
        quote: $q('.post-content blockquote p').text().trim()
      }
    }))

    return results
  } catch (error) {
    throw new Error(error.message)
  }
}

let handler = async (m, { conn }) => {
  try {
    let data = await animequote()
    let res = data[Math.floor(Math.random() * data.length)]

    let txt = `╔═══ ❖ • ✦ • ❖ ═══╗
      🌸 *ANIME QUOTES* 🌸
╚═══ ❖ • ✦ • ❖ ═══╝

👤 *Karakter* : ${res.char || '-'}
🎬 *Anime* : ${res.from_anime || '-'}
📺 *Episode* : ${res.episode || '-'}

💭 ❝ ${res.quote || '-'} ❞`

    await conn.reply(m.chat, txt, m)
  } catch (e) {
    await conn.reply(m.chat, '⚠️ Gagal mengambil quote anime, coba lagi ya~', m)
  }
}

handler.help = ['animequotes']
handler.tags = ['anime']
handler.command = /^animequotes$|^nmq$/i
handler.limit = false

module.exports = handler