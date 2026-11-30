// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari richbot
// plugins/channel/stalkch.js. Perbedaan dari sumber: TIDAK memakai
// ElysiaRuntime (reactTo shim richbot BUG: mengirim teks kosong); reaksi
// memakai raw sock; 'reply' dari ctx dispatcher TIDAK ada -> m.reply;
// kirim gambar via raw sock (LegacyClient.sendMessage memakai tanda tangan
// lama 4-arg). Logika scrape dipertahankan: OG tags halaman
// whatsapp.com/channel/<kode> (terverifikasi live dari VPS 2026-11-29).
// Perintah: .stalkch <link saluran>
const axios = require('axios')
const cheerio = require('cheerio')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const CODE = /^[A-Za-z0-9_-]{10,60}$/
const IMG_HOST = /(^|\.)(whatsapp\.net|whatsapp\.com|fbcdn\.net|facebook\.com)$/i
function normalize(input) {
  let s = String(input || '').trim().replace(/^<|>$/g, '')
  let m = s.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]{10,60})/i)
  if (m) return m[1]
  return CODE.test(s) ? s : ''
}
function parse(html) {
  let $ = cheerio.load(html)
  let og = (p) => $(`meta[property="og:${p}"]`).attr('content') || ''
  let name = og('title') || $('title').text().trim()
  let raw = og('description') || $('meta[name="description"]').attr('content') || ''
  let type = '', followers = '', desc = ''
  let head = raw.match(/^(Channel|Community|Group)\s*[•·]\s*([\d.,]+\s?[KMB]?)\s*(followers?|pengikut)/i)
  if (head) {
    type = head[1]
    followers = head[2]
    desc = raw.slice(head[0].length).replace(/^[\s•·\-–—]+/, '')
  } else {
    let f = raw.match(/([\d.,]+\s?[KMB]?)\s*(followers?|pengikut)/i)
    if (f) followers = f[1]
    desc = raw.replace(/^(Channel|Community|Group)\s*[•·][^•·]*[•·]?\s*/i, '')
  }
  desc = desc.replace(/\s+/g, ' ').trim()
  if (/^whatsapp\b/i.test(name) && desc) name = $('h1').first().text().trim() || name
  let verified = /verified_badge|"is_verified":true|"verified":true/.test(html) || $('[aria-label*="erified" i]').length > 0
  return { name: name.trim(), desc, followers, type, verified, image: og('image') }
}
let handler = async (m, { conn, args, usedPrefix }) => {
  let code = normalize(args && args[0])
  if (!code) return m.reply(`Format: ${usedPrefix}stalkch <link saluran>\nContoh: ${usedPrefix}stalkch https://whatsapp.com/channel/0029VbDT59vC1Fu4nO1w6t2d`)
  let url = `https://whatsapp.com/channel/${code}`
  let info
  try {
    let { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 20000, maxContentLength: 3 * 1024 * 1024, responseType: 'text' })
    info = parse(String(data))
  } catch (err) {
    console.log('[STALKCH]', err.message)
    return m.reply('❌ Gagal membaca halaman saluran. Pastikan link benar dan saluran masih ada.')
  }
  if (!info.name) return m.reply('❌ Saluran tidak ditemukan atau halamannya tidak memuat data.')
  let photo = null
  try {
    let u = new URL(info.image)
    if (u.protocol === 'https:' && IMG_HOST.test(u.hostname)) {
      let r = await axios.get(info.image, { responseType: 'arraybuffer', timeout: 20000, maxContentLength: 5 * 1024 * 1024, headers: { 'User-Agent': UA } })
      if (/^image\//i.test(r.headers['content-type'] || '')) photo = Buffer.from(r.data)
    }
  } catch {}
  let caption =
    `📡 *INFO SALURAN*\n\n` +
    `Nama: ${info.name}\n` +
    `Pengikut: ${info.followers || '-'}\n` +
    `Tipe: ${info.type || 'Channel'}\n` +
    `Status: ${info.verified ? '✅ Terverifikasi' : 'Belum terverifikasi'}\n` +
    `Link: ${url}` +
    (info.desc ? `\n\nDeskripsi: ${info.desc.slice(0, 600)}` : '')
  try {
    let raw = (conn && conn.sock) || conn
    let teks = `${caption}\n\n📋 Salin link: ${url}\n📋 Salin nama: ${info.name}`
    return await raw.sendMessage(m.chat, photo ? { image: photo, caption: teks } : { text: teks }, { quoted: m })
  } catch {
    return m.reply(caption)
  }
}
handler.help = ['stalkch <link saluran>']
handler.tags = ['tools']
handler.command = /^(stalkch|stlk)$/i
module.exports = handler
