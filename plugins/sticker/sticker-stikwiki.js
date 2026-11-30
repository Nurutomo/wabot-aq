// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/sticker/sticker-stikwiki.js -> plugins/sticker/sticker-stikwiki.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch A 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchA.md).
// cheerio: default export tidak ada di cheerio 1.2.0 -> import * as cheerio.
// '../../lib/sticker.js' dipenuhi shim plugins-foreign/xorizn-bot/src/engine/lumen/lib/sticker.js (-> lib/sticker.js target).
// STICKER WIKI ( search pack sticker)
// type : Plugin ESM 
// Source : https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R
// source Scrape : https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R/572
const axios = require('axios');
const cheerio = require('cheerio');
const { sticker } = require('../../lib/xorizn/lumen-sticker.js');

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) throw `Masukkan kata kunci untuk cari stiker!\n\nContoh:\n${usedPrefix + command} blue archive`

  let links = await searchByQuery(text)
  if (!links.length) throw '❌ Tidak ditemukan hasil stiker untuk kata kunci tersebut.'

  // Hasil pertama bisa berupa paket video (tanpa webp); coba sampai 3 paket.
  let res = null
  for (const link of links.slice(0, 3)) {
    res = await download(link)
    if (res && res.sticker.length) break
  }
  if (!res || !res.sticker.length) throw '❌ Tidak ditemukan file stiker yang dapat diunduh.'

  await m.reply(`📦 *${res.title}*\nMengirim 10 stiker...`)

  let packname = 'xorizn-bot'
  let author = 'By xorizn-bot'

  for (let url of res.sticker.slice(0, 10)) {
    try {
      let imgBuffer = await axios.get(url, {
        responseType: 'arraybuffer',
        headers: { 'User-Agent': 'Mozilla/5.0' }
      }).then(res => res.data)

      let stiker = await sticker(imgBuffer, false, packname, author)
      if (stiker) await conn.sendFile(m.chat, stiker, 'sticker.webp', '', m)
    } catch (e) {
      console.error('❌ Gagal stiker:', url)
    }
  }
}

handler.help = ['stikwiki <kata kunci>']
handler.tags = ['sticker']
handler.command = /^stikwiki$|^stkw$/i
handler.limit = true


// === SCRAPER ===

async function searchByQuery(query) {
  const url = "https://stickers.wiki/_actions/searchTags/"
  try {
    const { data } = await axios.post(url, { query }, {
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0",
        Origin: "https://stickers.wiki",
        Referer: "https://stickers.wiki/id/telegram/search/",
      },
    })

    if (!Array.isArray(data) || data.length < 3) return []

    const links = []
    const slugs = new Set()
    const indices = data[0]
    if (!Array.isArray(indices)) return []

    // API mengembalikan array terkompresi: tiap item adalah peta indeks
    // (mis. { i:2, s:3, ... }); slug paket ada di data[item.s], BUKAN di
    // data[idx+1] (itu hash id paket, halamannya 404).
    indices.forEach(idx => {
      if (idx < data.length) {
        const item = data[idx]
        if (item && typeof item === "object" && typeof item.s === "number") {
          const slug = data[item.s]
          if (typeof slug === "string" && /^[a-zA-Z][a-zA-Z0-9_\-]{2,}$/.test(slug)) {
            slugs.add(slug)
          }
        }
      }
    })

    slugs.forEach(slug => {
      links.push(`https://stickers.wiki/id/telegram/${slug}/`)
    })

    return links
  } catch (err) {
    console.error("Search Error:", err.message)
    return []
  }
}

async function download(url) {
  try {
    const { data } = await axios.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    })

    const $ = cheerio.load(data)
    const title = $("h1").first().text().trim()
    const sticker = []
    const seen = new Set()
    // Selektor lama (ld+json per stiker) sudah tidak ada di halaman saat ini;
    // ambil langsung URL webp ukuran penuh dari HTML (thumb .thumb.webp tidak cocok pola ini).
    const html = typeof data === "string" ? data : ""
    for (const m of html.matchAll(/https:\/\/assets\.stickers\.wiki\/img\/[A-Za-z0-9]+\.webp/g)) {
      if (!seen.has(m[0])) { seen.add(m[0]); sticker.push(m[0]) }
    }

    return { title, sticker }
  } catch (err) {
    console.error("Download Error:", err.message)
    return null
  }
}

module.exports = handler;
