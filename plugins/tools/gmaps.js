// plugins/tools/gmaps.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: RYO-YAMADA-MD plugins/tools/gmaps.js
// Lisensi sumber: GPL-3.0-or-later (RYO-YAMADA-MD) — disalin dengan atribusi, hormati lisensi.
// Perintah: gmaps
// Adaptasi: handler RYO (conn.reply) -> handler CJS target; sharp dipakai apa adanya.
// KONFLIK DIPANGKAS: `jarak` sudah dipakai plugin lain (ada di universe Stage 15) — hanya `gmaps` yang hidup.
// Catatan: scraping hasil Google Search; bila Google mengubah markup, caption bisa kosong tapi link Maps tetap dikirim.
'use strict'

const axios = require('axios')
const cheerio = require('cheerio')
const sharp = require('sharp')

const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/116.0'

async function jarak(dari, ke) {
  const html = (await axios.get('https://www.google.com/search?q=' + encodeURIComponent('jarak ' + dari + ' ke ' + ke) + '&hl=id', { headers: { 'User-Agent': userAgent } })).data
  const $ = cheerio.load(html)
  const obj = {}
  const img = html.split("var s='")?.[1]?.split("'")?.[0]
  obj.img = /^data:.*?\/.*?;base64,/i.test(img) ? Buffer.from(img.split(',')[1], 'base64') : ''
  obj.captions = []
  $('div.BbbuR.uc9Qxb.uE1RRc').each((index, element) => {
    const caption = $(element).text()?.trim()
    obj.captions.push(caption)
  })
  return obj
}

const handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const [dari, ke] = (text || '').split('|').map(s => (s || '').trim())
  if (!dari || !ke) return m.reply('Contoh: ' + (usedPrefix || '.') + (command || 'gmaps') + ' pekalongan|sukabumi')
  if (dari.toLowerCase() === ke.toLowerCase()) return m.reply('Dari dan tujuan sama — mau ke mana?')
  m.reply('Tunggu sebentar, sedang diminta petanya...')
  try {
    const result = await jarak(dari, ke)
    const link = 'https://www.google.com/maps/dir/' + encodeURIComponent(dari) + '/' + encodeURIComponent(ke) + '/'
    const caption = (result.captions.join('\n') ? result.captions.join('\n') + '\n\n' : '') + link
    if (result.img) {
      const resizedImgBuffer = await sharp(Buffer.from(result.img, 'base64')).toBuffer()
      return sock.sendMessage(m.chat, { image: resizedImgBuffer, caption }, { quoted: m })
    }
    return m.reply(caption)
  } catch (e) {
    console.error('[gmaps]', e.message)
    return m.reply('Gagal mengambil jarak: ' + (e.message || e))
  }
}
handler.help = ['gmaps dari|ke']
handler.tags = ['tools']
handler.command = ['gmaps']
handler.limit = true
module.exports = handler
