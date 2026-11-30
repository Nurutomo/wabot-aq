// [Migrasi RTXZY-MD 2026-11-30] GABUNG: plugins-foreign/RTXZY-MD/plugins/tools-cekidch.js
// (cekidch/ckdc) digabung ke file ini — fungsinya SAMA PERSIS dengan .stalkch:
// info channel WhatsApp (nama, subscriber, deskripsi, gambar) dari link/ID channel.
// Dipertahankan dari cekidch: percobaan API newsletter dulu (conn._client?.newsletter,
// memberi verification + creationTime + subscribersCount), fallback scrape halaman;
// perintah cekidch + ckdc; handler.limit = true. Dari stalkch lokal dipertahankan:
// parse scrape cheerio (tipe, verified badge, follower KMB), allowlist host gambar,
// batas ukuran, format caption INFO SALURAN. File duplikat foreign dihapus setelah
// backup; file ini yang dimuat (sudah ada di manifest).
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
function decodeEntities(str = '') {
  return str
    .replace(/&#0?39;|&#x27;/gi, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#x2022;|&#8226;/g, '•')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#\d+;/g, '')
}
function normalize(input) {
  let s = String(input || '').trim().replace(/^<|>$/g, '')
  let m = s.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]{10,60})/i)
    || s.match(/wa\.me\/channel\/([A-Za-z0-9_-]{10,60})/i)
  if (m) return m[1]
  // ID mentah diterima apa adanya (ala cekidch) — API/scrape yang memvalidasi.
  return s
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
  return { name: decodeEntities(name.trim()), desc: decodeEntities(desc), followers, type, verified, image: decodeEntities(og('image')) }
}
let handler = async (m, { conn, args, usedPrefix, command }) => {
  let code = normalize(args && args[0])
  if (!code) return m.reply(`Format: ${usedPrefix}${command || 'stalkch'} <link saluran>\nContoh: ${usedPrefix}${command || 'stalkch'} https://whatsapp.com/channel/0029VbDT59vC1Fu4nO1w6t2d`)
  let url = `https://whatsapp.com/channel/${code}`
  let info = null
  let via = 'web'
  // [cekidch] Coba API newsletter dulu (conn._client tidak ada di LegacyClient -> aman jatuh ke scrape).
  try {
    const newsletter = conn._client?.newsletter
    if (newsletter?.fetch) {
      const jid = code.endsWith('@newsletter') ? code : `${code}@newsletter`
      let meta = null
      try {
        meta = await newsletter.fetch(jid, { fetchFullImage: true })
      } catch (e) {
        try {
          meta = await newsletter.fetchByInvite(code, { fetchFullImage: true })
        } catch (e2) {
          console.error('stalkch newsletter api failed (jid + invite):', e?.message, '|', e2?.message)
        }
      }
      if (meta && meta.name) {
        let previewUrl = null
        if (meta.preview?.directPath) previewUrl = 'https://mmg.whatsapp.net' + meta.preview.directPath
        else if (typeof meta.picture === 'string') previewUrl = meta.picture
        else if (meta.picture?.directPath) previewUrl = 'https://mmg.whatsapp.net' + meta.picture.directPath
        info = {
          name: meta.name,
          followers: meta.subscribersCount != null ? String(meta.subscribersCount) : undefined,
          description: meta.description || '',
          picture: previewUrl,
          verification: meta.verification,
          creationTime: meta.creationTime,
          type: 'Channel',
          verified: Boolean(meta.verification),
        }
        via = 'api'
      }
    }
  } catch (err) {
    console.error('stalkch newsletter api error:', err?.message)
  }
  if (!info || !info.name) {
    try {
      let { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 20000, maxContentLength: 3 * 1024 * 1024, responseType: 'text' })
      info = parse(String(data))
      via = 'web'
    } catch (err) {
      console.log('[STALKCH]', err.message)
      return m.reply('❌ Gagal membaca halaman saluran. Pastikan link benar dan saluran masih ada.')
    }
  }
  if (!info.name) return m.reply('❌ Saluran tidak ditemukan atau halamannya tidak memuat data.')
  let photo = null
  try {
    let u = new URL(info.picture || info.image)
    if (u.protocol === 'https:' && IMG_HOST.test(u.hostname)) {
      let r = await axios.get(info.picture || info.image, { responseType: 'arraybuffer', timeout: 20000, maxContentLength: 5 * 1024 * 1024, headers: { 'User-Agent': UA } })
      if (/^image\//i.test(r.headers['content-type'] || '')) photo = Buffer.from(r.data)
    }
  } catch {}
  let caption =
    `📡 *INFO SALURAN*\n\n` +
    `Nama: ${info.name}\n` +
    `🆔 ID Channel: ${code}\n` +
    `Pengikut: ${info.followers || '-'}\n` +
    `Tipe: ${info.type || 'Channel'}\n` +
    `Status: ${info.verified ? '✅ Terverifikasi' : 'Belum terverifikasi'}\n` +
    (info.verification ? `Verifikasi: ${info.verification}\n` : '') +
    (info.creationTime ? `⏰ Waktu Dibuat: ${new Date(info.creationTime * 1000).toLocaleString()}\n` : '') +
    `Link: ${url}` +
    ((info.desc || info.description) ? `\n\nDeskripsi: ${(info.desc || info.description).slice(0, 600)}` : '') +
    `\n\n_(sumber: ${via === 'api' ? 'API WhatsApp' : 'halaman web channel'})_`
  try {
    let raw = (conn && conn.sock) || conn
    let teks = `${caption}\n\n📋 Salin link: ${url}\n📋 Salin nama: ${info.name}`
    return await raw.sendMessage(m.chat, photo ? { image: photo, caption: teks } : { text: teks }, { quoted: m })
  } catch {
    return m.reply(caption)
  }
}
handler.help = ['stalkch <link saluran>', 'cekidch <link/id channel>']
handler.tags = ['tools']
handler.command = /^(stalkch|stlk|cekidch|ckdc)$/i
handler.limit = true
module.exports = handler
