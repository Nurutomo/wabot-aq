// Berita via RSS langsung (pengganti API xteam yang mati) — 2026-11-28.
// Sumber LIVE terverifikasi dari VPS (GET 2026-11-28):
//   cnn       -> https://www.cnnindonesia.com/rss
//   antara    -> https://www.antaranews.com/rss/terkini.xml
//   republika -> https://www.republika.co.id/rss
//   cnbc      -> https://www.cnbcindonesia.com/rss
//   tribun    -> https://www.tribunnews.com/rss
// Belum tersedia (dibalas pesan jelas, bukan crash):
//   detik     -> rss.detik.com mati (liveness VPS 000, Prompt 2)
//   kompas    -> /rss dan /rss.xml dua-duanya 404 (2026-11-28)
//   liputan6  -> /rss dan /rss.xml dua-duanya 404 (2026-11-28)
//   jalantikus -> /feed/ 503 (2026-11-28)
// Parser: cheerio mode XML (dependensi langsung, sudah dipakai plugin lain).
// Format output dipertahankan seperti file lama (judul/tanggal/artikel/url/thumb).
let fetch = require('node-fetch')
let cheerio = require('cheerio')

let RSS = {
  cnn: 'https://www.cnnindonesia.com/rss',
  antara: 'https://www.antaranews.com/rss/terkini.xml',
  republika: 'https://www.republika.co.id/rss',
  cnbc: 'https://www.cnbcindonesia.com/rss',
  tribun: 'https://www.tribunnews.com/rss',
}

function cleanText(html) {
  if (!html) return ''
  return cheerio.load(html).text().replace(/\s+/g, ' ').trim()
}

function firstImage(html) {
  if (!html) return ''
  let m = html.match(/<img[^>]+src=["']([^"']+)["']/i)
  return m ? m[1].replace(/&amp;/g, '&') : ''
}

let handler = async (m, { conn, command }) => {
  const _ALIASMAP = { 'repu': 'republika', 'lip': 'liputan6', 'jal': 'jalantikus' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let cmd = (command || '').toLowerCase()
  let url = RSS[cmd]
  if (!url) {
    return m.reply(`Sumber berita *${cmd}* belum tersedia untuk saat ini. Coba sumber lain: cnn, antara, republika, cnbc, atau tribun.`)
  }
  try {
    let res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36' } })
    if (!res.ok) throw 'RSS ' + cmd + ' error (HTTP ' + res.status + ')'
    let xml = await res.text()
    let $ = cheerio.load(xml, { xml: true })
    let item = $('item').first()
    if (!item.length) throw 'Tidak ada berita dari ' + cmd
    let fields = {}
    item.children().each((_, el) => {
      let tag = (el.tagName || '').toLowerCase()
      if (!fields[tag]) fields[tag] = $(el).text().trim()
      if (tag === 'enclosure' || tag === 'media:content') {
        let u = $(el).attr('url')
        if (u && !fields.thumb) fields.thumb = u
      }
    })
    let judul = fields.title || ('Berita ' + cmd)
    let tanggal = fields.pubdate || ''
    let artikel = cleanText(fields['content:encoded'] || fields.description || '')
    let link = fields.link || fields.guid || ''
    let thumb = (fields.thumb || firstImage(fields.description || '')).replace(/&amp;/g, '&')
    let text = `\n_*${judul}*_\n_${tanggal}_\n\n${artikel}\n\n\n${link}\n  `.trim()
    if (thumb) {
      await conn.sendFile(m.chat, thumb, 'news.jpeg', text, m)
    } else {
      await m.reply(text)
    }
  } catch (e) {
    await m.reply(`Gagal mengambil berita ${cmd}: ${e.message || e}`)
  }
}
handler.help = ['cnn', 'antara', 'republika', 'cnbc', 'detik', 'kompas', 'liputan6', 'tribun', 'jalantikus']
handler.tags = ['berita']

handler.command = /^(cnn|antara|republika|cnbc|detik|kompas|liputan6|tribun|jalantikus|repu|lip|jal)$/i


module.exports = handler
