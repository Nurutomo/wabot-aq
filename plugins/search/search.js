// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-search.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-search.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-search.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: browser/search (.search — pencarian web), twittertrend
// (.twittertrend — tren Twitter Indonesia), lens (.lens — cari asal gambar anime
// via trace.moe + AniList), hololive (.hololive — cari video/channel Hololive).
// Implementasi ditulis dari nol memakai sumber publik tanpa key:
//  - pencarian web: Bing HTML scrape + Wikipedia REST summary (DDG lite diblokir challenge dari VPS)
//  - tren Twitter: getdaytrends.com/indonesia (HTML publik)
//  - lens: api.trace.moe (upload gambar / URL, tanpa key) + graphql.anilist.co
//  - hololive: halaman hasil pencarian YouTube (HTML publik)
// Trim konflik: googlesearch & gsearch sudah dimiliki rara-dl-googlesearch.js.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const TRACE_MOE = 'https://api.trace.moe/search'
const ANILIST = 'https://graphql.anilist.co'

const config = {
  name: 'search',
  alias: ['caridweb', 'gogleserach', 'googleserach', 'gsweb', 'searchweb', 'serach', 'websearch', 'trendingtwit', 'trendtwitter', 'twittertrend', 'twtrend', 'asalgambar', 'lens', 'reverselens', 'holochannels', 'holochid', 'hololive', 'holosearch', 'holovid', 'holovideos', 'crdw', 'gog', 'ggls', 'webs', 'trnd', 'trr', 'twi', 'twt', 'asal', 'rvr', 'hol', 'holo', 'hl', 'hls', 'hlv', 'hlvd'],
  category: 'search',
  description: 'Pencarian web (DDG), tren Twitter ID, lensa anime (trace.moe), Hololive (YouTube)',
  usage: '.search <query> | .twittertrend | .lens (balas gambar) | .hololive <kata kunci>'
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getText(url, tries = 3, extraHeaders = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA, ...extraHeaders }, validateStatus: () => true })
      if (r.status === 200 || r.status === 202) return String(r.data || '')
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function postJson(url, body, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.post(url, body, { timeout: 30000, headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1500 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
const short = (s, n = 200) => { const t = stripTags(s); return t.length > n ? t.slice(0, n) + '…' : t }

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
async function webSearch(q) {
  // 1) Wikipedia ringkasan (bila query cocok dengan artikel)
  let wiki = ''
  try {
    const w = await getText('https://id.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(q), 2)
    const j = JSON.parse(w)
    if (j?.extract) wiki = `📖 *${j.title} (Wikipedia)*\n${short(j.extract, 400)}\n${j.content_urls?.desktop?.page || ''}`
  } catch {}
  // 2) Pencarian web (Bing dulu; DDG lite diblokir challenge dari VPS)
  const results = await webResults(q, 7)

  const lines = results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.snip ? short(r.snip, 150) + '\n   ' : ''}${r.href}`)
  return `${wiki ? wiki + '\n\n' : ''}🔍 *Hasil pencarian: ${q}*\n\n${lines.join('\n\n')}\n\nSumber: Bing`
}

async function twitterTrends() {
  const html = await getText('https://getdaytrends.com/indonesia/')
  const found = []
  const seen = new Set()
  for (const m2 of html.matchAll(/\/trend\/([^"/]+)\//g)) {
    let name = ''
    try { name = decodeURIComponent(m2[1]) } catch { name = m2[1] }
    name = name.replace(/\+/g, ' ').trim()
    if (name && !seen.has(name.toLowerCase())) { seen.add(name.toLowerCase()); found.push(name) }
    if (found.length >= 10) break
  }
  if (!found.length) throw new Error('tren tidak ditemukan')
  return `🐦 *Trending Twitter — Indonesia*\n\n${found.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nSumber: getdaytrends.com`
}

async function anilistDetail(id) {
  try {
    const d = await postJson(ANILIST, { query: 'query ($id: Int) { Media(id: $id, type: ANIME) { title { romaji english } episodes seasonYear genres averageScore } }', variables: { id } }, 2)
    return d?.data?.Media || null
  } catch { return null }
}

async function lensSearch(m, text) {
  let imageUrl = ''
  const urlMatch = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp|gif)/i)
  if (urlMatch) imageUrl = urlMatch[0]
  let buf = null
  if (!imageUrl && m.quoted && typeof m.quoted.download === 'function') {
    try { buf = await m.quoted.download() } catch {}
  }
  if (!imageUrl && !buf) throw new Error('balas sebuah gambar dengan .lens, atau sertakan URL gambar (jpg/png/webp).')
  let data
  if (buf) {
    const fd = new FormData()
    fd.append('image', new Blob([buf]), 'shot.jpg')
    const r = await axios.post(TRACE_MOE + '?anilistInfo', fd, { timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (r.status !== 200) throw new Error('trace.moe HTTP ' + r.status)
    data = r.data
  } else {
    const r = await axios.get(TRACE_MOE + '?anilistInfo&url=' + encodeURIComponent(imageUrl), { timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (r.status !== 200) throw new Error('trace.moe HTTP ' + r.status)
    data = r.data
  }
  const results = (data?.result || []).filter((x) => x.similarity > 0.7).slice(0, 3)
  if (!results.length) return '🔍 Gambar ini tidak dikenali sebagai adegan anime (similarity < 70%). Coba screenshot lain yang lebih jelas.'
  const lines = []
  for (const x of results) {
    const info = x.anilist || {}
    const title = info.title?.english || info.title?.romaji || info.title?.native || 'Anime'
    lines.push(`• *${title}* — kemiripan ${(x.similarity * 100).toFixed(1)}%\n  Episode ${x.episode || '?'} • ${info.isAdult ? 'Dewasa' : 'Semua umur'}${info.genres?.length ? ` • ${info.genres.slice(0, 3).join(', ')}` : ''}\n  AniList: https://anilist.co/anime/${x.anilist?.id || ''}`)
  }
  return `🔍 *Asal Gambar (trace.moe)*\n\n${lines.join('\n\n')}`
}

function parseYtSearch(html) {
  const videos = []
  const chunks = String(html || '').split('"videoRenderer":')
  for (const c of chunks.slice(1)) {
    const vid = c.match(/"videoId":"([\w-]{11})"/)
    if (!vid) continue
    const title = c.match(/"title":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    const channel = c.match(/"longBylineText":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    const views = c.match(/"viewCountText":\s*\{\s*"simpleText":"([^"]+)"/)
    const published = c.match(/"publishedTimeText":\s*\{\s*"simpleText":"([^"]+)"/)
    videos.push({ id: vid[1], title: title ? title[1].replace(/\\"/g, '"') : '(tanpa judul)', channel: channel ? channel[1] : '', views: views ? views[1] : '', published: published ? published[1] : '' })
    if (videos.length >= 7) break
  }
  return videos
}
function parseYtChannels(html) {
  const chans = []
  const chunks = String(html || '').split('"channelRenderer":')
  for (const c of chunks.slice(1)) {
    const id = c.match(/"channelId":"(UC[\w-]{22})"/)
    const title = c.match(/"title":\s*\{\s*"simpleText":"((?:[^"\\]|\\.)*)"/)
    const subs = c.match(/"subscriberCountText":\s*\{\s*"simpleText":"([^"]+)"/)
    if (!id && !title) continue
    chans.push({ id: id ? id[1] : '', title: title ? title[1].replace(/\\"/g, '"') : '', subs: subs ? subs[1] : '' })
    if (chans.length >= 7) break
  }
  return chans
}
async function hololiveSearch(q, kind) {
  const query = 'hololive' + (q ? ' ' + q : '')
  const html = await getText('https://www.youtube.com/results?search_query=' + encodeURIComponent(query) + '&hl=en')
  if (kind === 'channels') {
    const chans = parseYtChannels(html)
    if (!chans.length) throw new Error('channel Hololive tidak ditemukan')
    return `🌸 *Channel Hololive: ${q || 'populer'}*\n\n${chans.map((c, i) => `${i + 1}. ${c.title}${c.subs ? ` — ${c.subs}` : ''}\n   https://www.youtube.com/channel/${c.id}`).join('\n\n')}`
  }
  const videos = parseYtSearch(html)
  if (!videos.length) {
    // Fallback: DDG
    const ddg = await webSearch(query + ' site:youtube.com')
    return `🌸 *Hololive: ${q || ''}*\n\nHasil YouTube tidak bisa dibaca langsung, ini hasil pencarian web:\n\n${ddg}`
  }
  return `🌸 *Hololive — ${q || 'terbaru'}*\n\n${videos.map((v, i) => `${i + 1}. ${v.title}\n   ${v.channel ? v.channel + ' • ' : ''}${v.views ? v.views + ' • ' : ''}${v.published}\n   https://youtu.be/${v.id}`).join('\n\n')}`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'asal': 'asalgambar', 'crdw': 'caridweb', 'ggls': 'googleserach', 'gog': 'gogleserach', 'hl': 'hololive', 'hls': 'holosearch', 'hlv': 'holovid', 'hlvd': 'holovideos', 'hol': 'holochannels', 'holo': 'holochid', 'rvr': 'reverselens', 'trnd': 'trendingtwit', 'trr': 'trendtwitter', 'twi': 'twittertrend', 'twt': 'twtrend', 'webs': 'websearch' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    if (['search', 'searchweb', 'websearch', 'gsweb', 'caridweb', 'gogleserach', 'googleserach', 'serach'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}search cara membuat nasi goreng`)
      return m.reply(await webSearch(text))
    }
    if (['twittertrend', 'trendingtwit', 'trendtwitter', 'twtrend'].includes(command)) {
      return m.reply(await twitterTrends())
    }
    if (['lens', 'asalgambar', 'reverselens'].includes(command)) {
      return m.reply(await lensSearch(m, text))
    }
    if (['hololive', 'holosearch', 'holovid', 'holovideos'].includes(command)) {
      return m.reply(await hololiveSearch(text, 'videos'))
    }
    if (['holochannels', 'holochid'].includes(command)) {
      return m.reply(await hololiveSearch(text, 'channels'))
    }
    return m.reply(`Contoh: ${p}search <query> | ${p}twittertrend | ${p}lens (balas gambar) | ${p}hololive <kata kunci>`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['search <query>', 'twittertrend', 'lens (balas gambar)', 'hololive <kata kunci>']
handler.tags = ['search']

module.exports = handler