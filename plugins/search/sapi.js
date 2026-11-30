// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-sapi.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-sapi.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-sapi.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: keluarga "sapi" Rara-AI (sapishop, sapimedia, sapiriset,
// sapitravel, sapimaps, sapihub) — pencarian belanja/media/riset/travel/peta
// via searchapi.io. searchapi.io BUTUH API KEY (api_key) -> TIDAK dipakai.
// Implementasi ditulis dari nol memakai sumber publik tanpa key:
//  - belanja: DuckDuckGo Lite + tautan pencarian toko (Amazon/eBay/Walmart/dll)
//  - gambar: Openverse (api.openverse.org); berita: Google News RSS
//  - lowongan: Remotive; reddit: DDG site:reddit.com; video YT: halaman YouTube
//  - buku: Open Library (+ Google Books bila tidak 429); keuangan: Yahoo Finance
//  - paten: DDG; karya ilmiah: OpenAlex (+ Semantic Scholar bila tidak 429)
//  - transkrip YT: youtube.com/api/timedtext (tanpa key)
//  - penerbangan/hotel: tautan pencarian (Google Flights, Skyscanner, Booking,
//    Agoda, Traveloka, Tiket.com) — harga live hanya di tautan
//  - peta: Nominatim (cari tempat) + OSRM (rute) — OpenStreetMap
// Trim konflik: gmaps sudah dimiliki plugin lain (target-commands.txt).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const NOM_UA = 'wabot-search/1.0 (research bot; contact: owner)'

const config = {
  name: 'sapihub',
  alias: ['amazon', 'amz', 'bestbuy', 'ebay', 'gshop', 'gshopping', 'sapishop', 'shein', 'shopg', 'walmart', 'gevents', 'gimages', 'gjobs', 'gnews', 'sapimedia', 'sapireddit', 'sapiyts', 'gbooks', 'gfinance', 'gpatents', 'sapiriset', 'scholar', 'ytranscript', 'gflights', 'ghotels', 'gtiket', 'sapitravel', 'gmapsreviews', 'grute', 'sapimaps', 'sapi', 'searchapi', 'searchapihub', 'sap', 'bes', 'gsh', 'sps', 'walm', 'gev', 'gim', 'spmd', 'sprd', 'spyt', 'gfi', 'gpa', 'sprs', 'scho', 'ytr', 'gfl', 'gho', 'sptr', 'gma', 'spmp', 'sei', 'seab'],
  category: 'search',
  description: 'Pencarian belanja/media/riset/travel/peta (sumber publik, tanpa key)',
  usage: '.sapihub | .sapishop <produk> | .gimages <kata> | .gnews <topik> | .scholar <topik> | .gmapsreviews <tempat> | .grute <dari> | <ke>'
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3, headers = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA, ...headers }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function getText(url, tries = 3, headers = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA, ...headers }, validateStatus: () => true })
      if (r.status === 200 || r.status === 202) return String(r.data || '')
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
const short = (s, n = 160) => { const t = stripTags(s); return t.length > n ? t.slice(0, n) + '…' : t }
function parseRss(xml) {
  const items = []
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || []
  for (const b of blocks) {
    const tag = (name) => {
      const m = b.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'))
      if (!m) return ''
      let v = m[1].trim()
      const c = v.match(/<!\[CDATA\[([\s\S]*?)\]\]>/)
      if (c) v = c[1]
      return stripTags(v)
    }
    const title = tag('title')
    const link = tag('link')
    if (title && link) items.push({ title, link, date: tag('pubDate') })
  }
  return items
}
async function webResults(q, n = 5) {
  // Pencarian web: Bing dulu (DDG lite/html diblokir challenge dari VPS, dites 2026-11-29).
  try {
    const html = await getText('https://www.bing.com/search?q=' + encodeURIComponent(q), 2)
    const results = []
    const blocks = String(html).split('b_algo')
    for (const b of blocks.slice(1)) {
      const titleM = b.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)
      if (!titleM) continue
      const hrefM = titleM[1].match(/href="([^"]+)"/) || b.match(/<a[^>]*href="([^"]+)"/)
      if (!hrefM) continue
      let href = stripTags(hrefM[1])
      if (/bing\.com\/ck\/a/i.test(href)) {
        try {
          const u = new URL(href).searchParams.get('u')
          if (u) {
            const dec = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4), 'base64').toString('utf8')
            for (const cand of [u.slice(2), u]) {
              const d = dec(cand)
              if (/^https?:\/\//i.test(d)) { href = d; break }
            }
          }
        } catch {}
      }
      if (!/^https?:\/\//i.test(href) || /bing\.com/i.test(href)) continue
      const snipM = b.match(/<p[^>]*>([\s\S]*?)<\/p>/)
      results.push({ title: stripTags(titleM[1]), href, snip: snipM ? stripTags(snipM[1]) : '' })
      if (results.length >= n) break
    }
    if (results.length) return results
  } catch {}
  // Fallback: DuckDuckGo Lite (sering challenge, tapi kadang lolos)
  try {
    const html = await getText('https://lite.duckduckgo.com/lite/?q=' + encodeURIComponent(q), 2)
    const results = []
    const linkRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
    const snipRe = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi
    const links = [...html.matchAll(linkRe)]
    const snips = [...html.matchAll(snipRe)]
    links.slice(0, n).forEach((m2, i) => {
      let href = stripTags(m2[1])
      try { const u = new URL(href, 'https://lite.duckduckgo.com'); const ud = u.searchParams.get('uddg'); if (ud) href = ud } catch {}
      results.push({ title: stripTags(m2[2]), href, snip: snips[i] ? stripTags(snips[i][1]) : '' })
    })
    return results
  } catch { return [] }
}
function renderResults(title, results, note = '') {
  if (!results.length) return `${title}\n\nTidak ada hasil ditemukan.`
  const lines = results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.snip ? short(r.snip, 140) + '\n   ' : ''}${r.href}`)
  return `${title}\n\n${lines.join('\n\n')}${note ? '\n\n' + note : ''}`
}
function parseYtSearch(html) {
  const videos = []
  const chunks = String(html || '').split('"videoRenderer":')
  for (const c of chunks.slice(1)) {
    const vid = c.match(/"videoId":"([\w-]{11})"/)
    if (!vid) continue
    const title = c.match(/"title":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    const channel = c.match(/"longBylineText":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    videos.push({ id: vid[1], title: title ? title[1].replace(/\\"/g, '"') : '(tanpa judul)', channel: channel ? channel[1] : '' })
    if (videos.length >= 5) break
  }
  return videos
}

const SHOP_LINKS = (q) => [
  `Amazon: https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  `eBay: https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}`,
  `Walmart: https://www.walmart.com/search?q=${encodeURIComponent(q)}`,
  `Best Buy: https://www.bestbuy.com/site/searchpage.jsp?st=${encodeURIComponent(q)}`,
  `Shein: https://www.shein.com/search/${encodeURIComponent(q)}`,
  `Tokopedia: https://www.tokopedia.com/search?st=product&q=${encodeURIComponent(q)}`,
  `Shopee: https://shopee.co.id/search?keyword=${encodeURIComponent(q)}`
]
async function shopText(q) {
  const results = await webResults(q + ' buy price', 5).catch(() => [])
  const links = SHOP_LINKS(q)
  const head = results.length ? renderResults(`🛒 *Belanja: ${q}*`, results) : `🛒 *Belanja: ${q}*`
  return `${head}\n\n*Cari di toko:*\n${links.map((l) => '• ' + l).join('\n')}\n\n(Harga live hanya di tautan toko.)`
}
async function imagesText(m, sock, q) {
  const d = await getJson(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=5`, 2)
  const items = d?.results || []
  if (!items.length) return `Gambar "${q}" tidak ditemukan di Openverse.`
  const first = items[0]
  const list = items.map((it, i) => `${i + 1}. ${short(it.title || 'tanpa judul', 80)} — ${it.license || ''}\n   ${it.foreign_landing_url || it.url}`).join('\n\n')
  if (sock && typeof sock.sendMessage === 'function' && first.url) {
    try {
      const r = await axios.get(first.url, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const buf = Buffer.from(r.data || [])
      if (r.status === 200 && buf.length > 1000) {
        await sock.sendMessage(m.chat, { image: buf, caption: `🖼️ *Gambar: ${q}*\n\n${list}` }, { quoted: m })
        return
      }
    } catch {}
  }
  await m.reply(`🖼️ *Gambar: ${q}*\n\n${list}`)
}
async function newsText(q) {
  const xml = await getText('https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=id&gl=ID&ceid=ID:id')
  const items = parseRss(xml).slice(0, 6)
  if (!items.length) return `Berita "${q}" tidak ditemukan.`
  return `📰 *Berita: ${q}*\n\n${items.map((it, i) => `${i + 1}. ${it.title}\n   ${it.link}`).join('\n\n')}`
}
async function jobsText(q) {
  const d = await getJson(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=6`, 2)
  const jobs = d?.jobs || []
  if (!jobs.length) return `Lowongan remote "${q}" tidak ditemukan.`
  return `💼 *Lowongan Remote: ${q}*\n\n${jobs.map((j, i) => `${i + 1}. ${j.title} — ${j.company_name}\n   ${j.candidate_required_location || 'Remote'}\n   ${j.url}`).join('\n\n')}\n\nSumber: Remotive`
}
async function booksText(q) {
  let lines = []
  try {
    const d = await getJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`, 2)
    for (const b of (d?.docs || []).slice(0, 5)) {
      lines.push(`• *${b.title}*\n  ${((b.author_name || []).join(', ')) || 'penulis tidak diketahui'} • ${b.first_publish_year || '?'}\n  https://openlibrary.org${b.key}`)
    }
  } catch {}
  if (!lines.length) {
    try {
      const d = await getJson(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5`, 2)
      for (const it of (d?.items || []).slice(0, 5)) {
        const v = it.volumeInfo || {}
        lines.push(`• *${v.title}*\n  ${(v.authors || []).join(', ') || '?'} • ${v.publishedDate || '?'}\n  ${v.infoLink || ''}`)
      }
    } catch {}
  }
  if (!lines.length) return `Buku "${q}" tidak ditemukan.`
  return `📚 *Buku: ${q}*\n\n${lines.join('\n\n')}`
}
async function financeText(q) {
  const sym = String(q || '').trim().toUpperCase()
  if (!sym) throw new Error('contoh: .gfinance BBRI.JK atau BTC-USD')
  const d = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, 2)
  const meta = d?.chart?.result?.[0]?.meta
  if (!meta) return `Simbol "${sym}" tidak ditemukan di Yahoo Finance.`
  const price = meta.regularMarketPrice
  const prev = meta.chartPreviousClose
  const chg = price != null && prev ? (((price - prev) / prev) * 100).toFixed(2) : '?'
  return `💹 *${meta.shortName || sym} (${sym})*\n\nHarga: ${price != null ? price.toLocaleString('en-US') : '-'}\nPerubahan: ${chg}% (vs penutupan sebelumnya)\nTertinggi 52m: ${meta.fiftyTwoWeekHigh ?? '-'}\nTerendah 52m: ${meta.fiftyTwoWeekLow ?? '-'}\nMata uang: ${meta.currency || '-'}\n\nSumber: Yahoo Finance (data indikatif)`
}
async function scholarText(q) {
  let lines = []
  try {
    const d = await getJson(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=5`, 2)
    for (const w of (d?.results || []).slice(0, 5)) {
      const title = w.title || '?'
      const year = w.publication_year || '?'
      const authors = (w.authorships || []).slice(0, 3).map((a) => a.author?.display_name).filter(Boolean).join(', ')
      lines.push(`• *${short(title, 100)}*\n  ${authors || '?'} (${year}) • dikutip ${w.cited_by_count ?? 0}x\n  ${w.doi ? 'https://doi.org/' + w.doi : (w.open_access?.oa_url || w.primary_location?.landing_page_url || '')}`)
    }
  } catch {}
  if (!lines.length) {
    try {
      const d = await getJson(`https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(q)}&limit=5&fields=title,authors,year,url`, 2)
      for (const p of (d?.data || []).slice(0, 5)) {
        lines.push(`• *${short(p.title, 100)}*\n  ${(p.authors || []).map((a) => a.name).join(', ') || '?'} (${p.year || '?'})\n  ${p.url || ''}`)
      }
    } catch {}
  }
  if (!lines.length) return `Karya ilmiah "${q}" tidak ditemukan.`
  return `🎓 *Karya Ilmiah: ${q}*\n\n${lines.join('\n\n')}\n\nSumber: OpenAlex`
}
async function transcriptText(q) {
  let videoId = ''
  const vm = String(q || '').match(/(?:v=|youtu\.be\/)([\w-]{11})/)
  if (vm) videoId = vm[1]
  else {
    try {
      const html = await getText('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&hl=en')
      const videos = parseYtSearch(html)
      if (videos.length) videoId = videos[0].id
    } catch {}
    if (!videoId) {
      try {
        const d = await getJson(`https://api.kyio.web.id/api/v2/search/youtube?q=${encodeURIComponent(q)}`, 2)
        const res = d?.result ?? d?.data ?? d
        const arr = Array.isArray(res) ? res : (res?.results || [])
        const first = arr[0]
        const u = typeof first === 'string' ? first : (first?.url || first?.link || '')
        const vm2 = String(u).match(/(?:v=|youtu\.be\/)([\w-]{11})/)
        if (vm2) videoId = vm2[1]
      } catch {}
    }
    if (!videoId) return `Video "${q}" tidak ditemukan.`
  }
  for (const lang of ['en', 'id']) {
    try {
      const d = await getJson(`https://www.youtube.com/api/timedtext?v=${videoId}&lang=${lang}&fmt=json3`, 2)
      const text = (d?.events || []).flatMap((e) => (e.segs || []).map((s) => s.utf8)).join('').replace(/\s+/g, ' ').trim()
      if (text) return `📝 *Transkrip YouTube* (${lang})\nhttps://youtu.be/${videoId}\n\n${text.slice(0, 3500)}${text.length > 3500 ? '\n\n...(dipotong)' : ''}`
    } catch {}
  }
  return `Transkrip tidak tersedia untuk video ini (https://youtu.be/${videoId}) — video mungkin tidak punya subtitle.`
}
function travelText(kind, q) {
  const e = encodeURIComponent(q || '')
  if (kind === 'flights') {
    return `✈️ *Penerbangan: ${q}*\n\n• Google Flights: https://www.google.com/travel/flights?q=${e}\n• Skyscanner: https://www.skyscanner.co.id/transport/flights/?q=${e}\n• Traveloka: https://www.traveloka.com/id-id/flight\n• Tiket.com: https://www.tiket.com/pesawat\n\n(Harga & jadwal live hanya di tautan — bot tidak punya akses API penerbangan gratis.)`
  }
  return `🏨 *Hotel: ${q}*\n\n• Booking.com: https://www.booking.com/searchresults.html?ss=${e}\n• Agoda: https://www.agoda.com/id-id/search?city=${e}\n• Traveloka: https://www.traveloka.com/id-id/hotel\n• Tiket.com: https://www.tiket.com/hotel\n\n(Harga live hanya di tautan.)`
}
async function nominatim(q) {
  const d = await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&extratags=1&limit=3`, 2, { 'User-Agent': NOM_UA })
  return Array.isArray(d) ? d : []
}
async function mapsReviewText(q) {
  const results = await nominatim(q)
  if (!results.length) return `Tempat "${q}" tidak ditemukan di OpenStreetMap.`
  const lines = results.map((r, i) => {
    const tags = r.extratags || {}
    const addr = r.address || {}
    const bits = [`${i + 1}. *${r.display_name}*`]
    if (tags.opening_hours) bits.push(`Jam buka: ${tags.opening_hours}`)
    if (tags.phone || tags['contact:phone']) bits.push(`Telp: ${tags.phone || tags['contact:phone']}`)
    if (tags.website || tags['contact:website']) bits.push(`Web: ${tags.website || tags['contact:website']}`)
    if (r.lat) bits.push(`Koordinat: ${r.lat}, ${r.lon}`)
    bits.push(`Peta: https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=17/${r.lat}/${r.lon}`)
    return bits.join('\n   ')
  })
  return `🗺️ *Tempat: ${q}*\n\n${lines.join('\n\n')}\n\n(Catatan: OpenStreetMap tidak menyediakan ulasan/review pengguna.)`
}
async function routeText(arg) {
  const parts = String(arg || '').split('|').map((s) => s.trim())
  if (parts.length < 2 || !parts[0] || !parts[1]) throw new Error('contoh: .grute Monas Jakarta | Bandung')
  const [a, b] = await Promise.all([nominatim(parts[0]), nominatim(parts[1])])
  if (!a.length) return `Tempat asal "${parts[0]}" tidak ditemukan.`
  if (!b.length) return `Tempat tujuan "${parts[1]}" tidak ditemukan.`
  const d = await getJson(`https://router.project-osrm.org/route/v1/driving/${a[0].lon},${a[0].lat};${b[0].lon},${b[0].lat}?overview=false`, 2)
  const route = (d?.routes || [])[0]
  if (!route) return 'Rute tidak ditemukan.'
  const km = (route.distance / 1000).toFixed(1)
  const mins = Math.round(route.duration / 60)
  return `🗺️ *Rute: ${parts[0]} → ${parts[1]}*\n\nJarak: ${km} km\nWaktu tempuh (mobil): ${mins} menit\n\nDari: ${a[0].display_name}\nKe: ${b[0].display_name}\nPeta: https://www.openstreetmap.org/directions?from=${a[0].lat}%2C${a[0].lon}&to=${b[0].lat}%2C${b[0].lon}\n\nSumber: OSRM / OpenStreetMap`
}
function sapiMenu(p) {
  return `🔎 *Sapi Hub — Pencarian*\n\n` +
    `*Belanja:* ${p}sapishop <produk>\n` +
    `*Media:* ${p}gimages <kata> • ${p}gnews <topik> • ${p}gjobs <kata> • ${p}gevents <kata> • ${p}sapireddit <kata> • ${p}sapiyts <kata>\n` +
    `*Riset:* ${p}gbooks <judul> • ${p}gfinance <simbol> • ${p}gpatents <kata> • ${p}scholar <topik> • ${p}ytranscript <judul/url YT>\n` +
    `*Travel:* ${p}gflights <rute> • ${p}ghotels <kota> • ${p}gtiket <apa>\n` +
    `*Peta:* ${p}gmapsreviews <tempat> • ${p}grute <dari> | <ke>`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bes': 'bestbuy', 'gev': 'gevents', 'gfi': 'gfinance', 'gfl': 'gflights', 'gho': 'ghotels', 'gim': 'gimages', 'gma': 'gmapsreviews', 'gpa': 'gpatents', 'gsh': 'gshopping', 'sap': 'sapihub', 'scho': 'scholar', 'seab': 'searchapihub', 'sei': 'searchapi', 'spmd': 'sapimedia', 'spmp': 'sapimaps', 'sprd': 'sapireddit', 'sprs': 'sapiriset', 'sps': 'sapishop', 'sptr': 'sapitravel', 'spyt': 'sapiyts', 'walm': 'walmart', 'ytr': 'ytranscript' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    if (['sapi', 'sapihub', 'searchapi', 'searchapihub', 'sapimedia', 'sapiriset', 'sapitravel', 'sapimaps'].includes(command)) return m.reply(sapiMenu(p))
    if (['amazon', 'amz', 'bestbuy', 'ebay', 'gshop', 'gshopping', 'sapishop', 'shein', 'shopg', 'walmart'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}sapishop sepatu lari`)
      return m.reply(await shopText(text))
    }
    if (command === 'gimages') {
      if (!text) return m.reply(`Contoh: ${p}gimages kucing`)
      return imagesText(m, sock, text)
    }
    if (command === 'gnews') {
      if (!text) return m.reply(`Contoh: ${p}gnews teknologi`)
      return m.reply(await newsText(text))
    }
    if (command === 'gjobs') {
      if (!text) return m.reply(`Contoh: ${p}gjobs developer`)
      return m.reply(await jobsText(text))
    }
    if (command === 'gevents') {
      if (!text) return m.reply(`Contoh: ${p}gevents konser jakarta`)
      const results = await webResults('events ' + text, 5)
      return m.reply(renderResults(`🎟️ *Acara: ${text}*`, results))
    }
    if (command === 'sapireddit') {
      if (!text) return m.reply(`Contoh: ${p}sapireddit anime`)
      const results = await webResults('reddit.com ' + text, 8)
      const redditOnly = results.filter((r) => /reddit\.com/i.test(r.href)).slice(0, 5)
      return m.reply(renderResults(`🤖 *Reddit: ${text}*`, redditOnly, '(Reddit butuh login untuk API — hasil via pencarian web.)'))
    }
    if (command === 'sapiyts') {
      if (!text) return m.reply(`Contoh: ${p}sapiyts tutorial gitar`)
      const html = await getText('https://www.youtube.com/results?search_query=' + encodeURIComponent(text) + '&hl=en')
      const videos = parseYtSearch(html)
      if (!videos.length) return `Video "${text}" tidak ditemukan.`
      return m.reply(`▶️ *YouTube: ${text}*\n\n${videos.map((v, i) => `${i + 1}. ${v.title}\n   ${v.channel}\n   https://youtu.be/${v.id}`).join('\n\n')}`)
    }
    if (command === 'gbooks') {
      if (!text) return m.reply(`Contoh: ${p}gbooks harry potter`)
      return m.reply(await booksText(text))
    }
    if (command === 'gfinance') return m.reply(await financeText(text))
    if (command === 'gpatents') {
      if (!text) return m.reply(`Contoh: ${p}gpatents mesin kopi`)
      const results = await webResults('patent ' + text, 5)
      return m.reply(renderResults(`📜 *Paten: ${text}*`, results))
    }
    if (command === 'scholar') {
      if (!text) return m.reply(`Contoh: ${p}scholar machine learning`)
      return m.reply(await scholarText(text))
    }
    if (command === 'ytranscript') return m.reply(await transcriptText(text))
    if (command === 'gflights') {
      if (!text) return m.reply(`Contoh: ${p}gflights jakarta surabaya`)
      return m.reply(travelText('flights', text))
    }
    if (['ghotels', 'gtiket'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}ghotels bandung`)
      return m.reply(travelText('hotels', text))
    }
    if (command === 'gmapsreviews') {
      if (!text) return m.reply(`Contoh: ${p}gmapsreviews monas`)
      return m.reply(await mapsReviewText(text))
    }
    if (command === 'grute') return m.reply(await routeText(text))
    return m.reply(sapiMenu(p))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['sapihub', 'sapishop <produk>', 'gimages <kata>', 'gnews <topik>', 'scholar <topik>', 'gmapsreviews <tempat>', 'grute <dari> | <ke>']
handler.tags = ['search']

module.exports = handler