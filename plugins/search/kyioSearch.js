// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-kyioSearch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-kyioSearch.js
'use strict'

// rara-searchAnime-kyioSearch.js
// Rewrite klaster 2849 + 2852 + 2855 (Rara-AI) — pencarian & info via API publik Kyio (api.kyio.web.id, tanpa key).
// Ditulis dari perilaku (probe endpoint dari VPS 2026-11-29), bukan salinan kode Rara-AI.
// Mesin generik berbasis TABLE: tiap command = satu baris (path + jenis render + parameter).
// Probe 1 (99 endpoint, 2026-11-29): 60x 200, 11x 429 (limit bersama, flaky), 16x 400 (param salah —
//   di-probe ulang dengan param benar), 7x 403, 3x 500, 2x 404. Probe 2 (31 endpoint): 24x 200,
//   kyiopontianakpost 400 (VALIDATION_ERROR — situs sumber berubah layout), kyiomlbb 404 (ID tidak
//   ditemukan — endpoint hidup, 404 = ID salah), kyiotiktokuser & kyiotiktokstalk2 404 (akun resmi
//   @tiktok pun "tidak ditemukan" — lookup TikTok upstream mati), kyiobandinghp 404 + kyiospekhp 403
//   (GSMArena upstream diblokir, dikonfirmasi probe 3 dengan nama model persis).
// DITOLAK dari klaster ini (tidak ada di TABLE):
//   - Premium Kyio (403 PREMIUM_REQUIRED): kyiopixiv, kyiolyrics3, kyiogoogle, kyiodapodik
//   - Endpoint tidak ada (404 NOT_FOUND): kyiopddikti, kyiolyrics2
//   - Upstream rusak (500 PLUGIN_ERROR): kyiowikipedia (Wikipedia Search Error)
//   - Host/sumber mati: kyiopontianakpost (400 VALIDATION_ERROR), kyiobandinghp (404), kyiospekhp (403 GSMArena)
//   - Lookup mati: kyiotiktokuser, kyiotiktokstalk2 (404 untuk @tiktok resmi)
//   - Bypass berbayar / bajakan: kyioan1 & kyioapkmody (APK mod), kyiokomiku (scanlation), kyioklikxxi (streaming bajakan)
// Kyio free tier 10 RPM dibagi semua worker lewat IP VPS yang sama — 429 ditangani dengan retry + backoff,
// dan pesan limit yang jelas bila tetap 429.
const axios = require('axios')

const KYIO = 'https://api.kyio.web.id'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
const short = (s, n = 200) => { const t = stripTags(s); return t.length > n ? t.slice(0, n) + '…' : t }

// GET ke Kyio dengan retry untuk 429/5xx (limit bersama). Mengembalikan isi result/data, atau melempar
// Error dengan pesan ramah (pesan error asli Kyio dipakai bila ada).
async function kyio(path, params = {}) {
  const qs = new URLSearchParams(params).toString()
  const url = KYIO + path + (qs ? '?' + qs : '')
  let last = null
  for (let i = 0; i < 3; i++) {
    try {
      const r = await axios.get(url, { timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const d = r.data
      if (r.status === 200) {
        if (d?.error) throw new Error(d.error.message || 'Kyio error')
        return d?.result ?? d?.data ?? d
      }
      if (r.status === 429) { last = new Error('RATE_LIMIT'); await sleep(7000); continue }
      if (r.status === 403 && d?.error?.code === 'PREMIUM_REQUIRED') throw new Error('Endpoint ini premium di Kyio.')
      if (d?.error?.message) throw new Error(d.error.message)
      last = new Error('Kyio HTTP ' + r.status)
      if (r.status >= 500) { await sleep(3000); continue }
      throw last
    } catch (e) {
      if (e.message === 'RATE_LIMIT') continue
      if (e.code === 'ECONNABORTED' || e.message?.includes('timeout')) { last = e; await sleep(3000); continue }
      throw e
    }
  }
  throw new Error('Kyio sedang limit (10/menit, dipakai bersama) — coba lagi sekitar 1 menit lagi.')
}

function unwrapItems(res) {
  if (Array.isArray(res)) return res
  if (res && typeof res === 'object') {
    for (const k of ['results', 'data', 'items', 'jobs', 'illusts', 'artworks', 'products', 'list', 'rows', 'posts']) {
      if (Array.isArray(res[k])) return res[k]
    }
    return [res]
  }
  return []
}
// Ratakan node bersarang (mis. Brainly: {node:{content}}).
function flatItem(it) {
  if (!it || typeof it !== 'object') return {}
  const node = it.node && typeof it.node === 'object' ? it.node : {}
  return { ...node, ...it }
}
function itemTitle(it) {
  it = flatItem(it)
  return it.title || it.name || it.word || it.query || it.username || it.id || ''
}
function itemLink(it) {
  it = flatItem(it)
  if (it.videoId) return 'https://www.youtube.com/watch?v=' + it.videoId
  if (it.external_urls?.spotify) return it.external_urls.spotify
  return it.url || it.link || it.cover || it.image || it.img || ''
}
function itemDesc(it) {
  it = flatItem(it)
  if (Array.isArray(it.arti)) return it.arti.slice(0, 3).join(' | ')
  if (it.company || it.location) return [it.company, it.location, it.salary].filter(Boolean).join(' • ')
  if (it.artists) return Array.isArray(it.artists) ? it.artists.map((a) => a?.name || a).join(', ') : String(it.artists)
  return it.description || it.snippet || it.body || it.content || it.message || ''
}
function renderList(label, res, n = 6) {
  const items = unwrapItems(res)
  if (!items.length) return `${label}\n\nTidak ada hasil ditemukan.`
  const lines = items.slice(0, n).map((raw, i) => {
    const it = flatItem(raw)
    const t = itemTitle(it) || '(tanpa judul)'
    const link = itemLink(it)
    const desc = short(itemDesc(it), 160)
    const date = it.date || it.pubDate || it.published_at || it.created_at || ''
    return `${i + 1}. ${t}${date ? ` (${short(date, 25)})` : ''}${desc ? `\n   ${desc}` : ''}${link ? `\n   ${link}` : ''}`
  })
  return `${label}\n\n${lines.join('\n\n')}\n\nSumber: Kyio`
}
// Render objek tunggal sebagai daftar kunci-nilai (untuk stalk/profil/IP).
function renderKV(label, res, maxFields = 14) {
  if (Array.isArray(res)) return renderList(label, res)
  if (!res || typeof res !== 'object') return `${label}\n\n${String(res ?? 'Tidak ada data.')}`
  const skip = new Set(['avatar', 'thumbnail', 'img', 'image', 'cover', 'profile_pic', 'success', 'status'])
  const lines = []
  for (const [k, v] of Object.entries(res)) {
    if (v == null || v === '' || skip.has(k)) continue
    if (typeof v === 'object') {
      if (k === 'profile_data' || k === 'profile_info' || k === 'isp' || k === 'location') {
        for (const [k2, v2] of Object.entries(v)) {
          if (v2 == null || v2 === '' || typeof v2 === 'object') continue
          lines.push(`• ${fmtKey(k2)}: ${short(String(v2), 200)}`)
        }
        continue
      }
      continue
    }
    lines.push(`• ${fmtKey(k)}: ${short(String(v), 200)}`)
    if (lines.length >= maxFields) break
  }
  if (!lines.length) return `${label}\n\nTidak ada data.`
  return `${label}\n\n${lines.join('\n')}\n\nSumber: Kyio`
}
function fmtKey(k) {
  const map = { full_name: 'Nama lengkap', followers: 'Pengikut', following: 'Mengikuti', posts: 'Postingan', biography: 'Bio', external_url: 'Tautan luar', country: 'Negara', countryCode: 'Kode negara', regionName: 'Provinsi', city: 'Kota', zip: 'Kode pos', timezone: 'Zona waktu', isp: 'ISP', org: 'Organisasi', asn: 'ASN', ip: 'IP', type: 'Tipe', screen_name: 'Username', description: 'Deskripsi', created_at: 'Dibuat', userId: 'User ID', zoneId: 'Zone ID', waktu: 'Waktu', lintang: 'Lintang', bujur: 'Bujur', magnitudo: 'Magnitudo', kedalaman: 'Kedalaman', wilayah: 'Wilayah', potensi: 'Potensi' }
  return map[k] || k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

// TABLE: satu baris per command. kind: list | kv | lyrics | answer | kbbi | news | special:<nama>.
// params: 'q' (default {q: teks}) | 'none' | fungsi (teks) => objek query.
const TABLE = [
  // --- klaster 2849: pencarian umum (umbrella: kyiosearch) ---
  { cmd: 'kyioonesearch', path: '/api/v2/search/onesearch', kind: 'list', label: '🔍 *Pencarian: ' },
  { cmd: 'kyiobluearchivesearch', path: '/api/v2/bluearchive-search', kind: 'list', label: '🎮 *Blue Archive: ' },
  { cmd: 'kyiopixiv2', path: '/api/v2/search/pixiv-v2', kind: 'list', label: '🎨 *Pixiv: ' },
  { cmd: 'kyiomangadex', path: '/api/v2/search/mangadex', kind: 'list', label: '📚 *MangaDex: ' },
  { cmd: 'kyiostickerlysearch', path: '/api/v2/search/stickerly', kind: 'list', label: '🏷️ *Stickerly: ' },
  { cmd: 'kyiomelolo', path: '/api/v2/search/melolo', kind: 'list', label: '📖 *Melolo: ' },
  { cmd: 'kyioapkpure', path: '/api/v2/search/apkpure', kind: 'list', label: '📱 *APKPure: ' },
  { cmd: 'kyioplaystore', path: '/api/v2/search/playstore', kind: 'list', label: '▶️ *Play Store: ' },
  { cmd: 'kyioscribd', path: '/api/v2/search/scribd', kind: 'list', label: '📄 *Scribd: ' },
  { cmd: 'kyiokbbi', path: '/api/v2/search/kbbi', kind: 'kbbi', label: '📖 *KBBI: ' },
  { cmd: 'kyiokbbi2', path: '/api/v2/search/kbbi-v2', kind: 'kbbi', label: '📖 *KBBI: ' },
  { cmd: 'kyiostackoverflow', path: '/api/v2/search/stackoverflow', kind: 'list', label: '💻 *Stack Overflow: ' },
  { cmd: 'kyiosteam', path: '/api/v2/search/steam', kind: 'list', label: '🎮 *Steam: ' },
  { cmd: 'kyiogsmarena', path: '/api/v2/search/gsmarena', kind: 'list', label: '📱 *GSMArena: ' },
  { cmd: 'kyiotmdb', path: '/api/v2/search/tmdb-movie', kind: 'list', label: '🎬 *TMDB: ' },
  { cmd: 'kyiojobstreet', path: '/api/v2/search/jobstreet', kind: 'list', label: '💼 *JobStreet: ' },
  { cmd: 'kyionpm', path: '/api/v2/search/npm', kind: 'list', label: '📦 *npm: ' },
  { cmd: 'kyiowikipedia2', path: '/api/v2/search/wikipedia-v2', kind: 'list', label: '📖 *Wikipedia: ' },
  { cmd: 'kyioacode', path: '/api/v2/search/acode', kind: 'list', label: '🧩 *Acode: ' },
  { cmd: 'kyioloker', path: '/api/v2/search/loker', kind: 'list', label: '💼 *Loker: ' },
  { cmd: 'kyiolyrics', path: '/api/v2/search/lyrics', kind: 'lyrics', label: '🎵 *Lirik: ' },
  { cmd: 'kyioigreels', path: '/api/v2/search/reels', kind: 'list', label: '🎬 *IG Reels: ' },
  { cmd: 'kyiowebai', path: '/api/v2/search/web-ai', kind: 'answer', label: '🤖 *Web AI: ' },
  { cmd: 'kyiowebsearch', path: '/api/v2/search/web', kind: 'list', label: '🔍 *Web: ' },
  { cmd: 'kyiofbsearch', path: '/api/v2/search/facebook', kind: 'list', label: '📘 *Facebook: ' },
  { cmd: 'kyiohuggingface', path: '/api/v2/search/huggingface', kind: 'list', label: '🤗 *Hugging Face: ' },
  { cmd: 'kyiowebtoons', path: '/api/v2/search/webtoons', kind: 'list', label: '📱 *Webtoon: ' },
  { cmd: 'kyiotokopedia', path: '/api/v2/search/tokopedia', kind: 'list', label: '🛒 *Tokopedia: ' },
  { cmd: 'kyioytsearch', path: '/api/v2/search/youtube', kind: 'list', label: '▶️ *YouTube: ' },
  { cmd: 'kyioytmusic', path: '/api/v2/search/ytmusic', kind: 'list', label: '🎵 *YT Music: ' },
  { cmd: 'kyiospotifysearch', path: '/api/v2/search/spotify-v2', kind: 'list', label: '🎵 *Spotify: ' },
  { cmd: 'kyioytsearch2', path: '/api/v2/search/yt-v2', kind: 'list', label: '▶️ *YouTube: ' },
  { cmd: 'kyioytsearch3', path: '/api/v2/search/yt138', kind: 'list', label: '▶️ *YouTube: ' },
  { cmd: 'kyiopinterestsearch', path: '/api/v2/search/pinterest', kind: 'list', label: '📌 *Pinterest: ' },
  { cmd: 'kyiotiktoksearch', path: '/api/v2/search/tiktok', kind: 'list', label: '🎵 *TikTok: ' },
  { cmd: 'kyiotiktoksearch2', path: '/api/v2/search/tiktok-v2', kind: 'list', label: '🎵 *TikTok: ' },
  { cmd: 'kyioigsearch', path: '/api/v2/search/ig', kind: 'list', label: '📸 *Instagram: ' },
  { cmd: 'kyiotwitterjobs', path: '/api/v2/search/twitter-jobs', kind: 'list', label: '💼 *Twitter Jobs: ' },
  { cmd: 'kyiobrainly', path: '/api/v2/search/brainly', kind: 'list', label: '📚 *Brainly: ' },
  // --- klaster 2852: info & stalk (umbrella: kyioinfo) ---
  { cmd: 'kyiosipongi', path: '/api/v2/info/sipongi', kind: 'kv', params: 'none', label: '🔥 *SiPongi (Karhutla):*' },
  { cmd: 'kyiomlbb', path: '/api/v2/stalk/ml', kind: 'special:mlbb', label: '🎮 *Mobile Legends:*', usage: '.kyiomlbb <id> <server> (contoh: .kyiomlbb 12345678 2001)' },
  { cmd: 'kyiomlbbstalk', path: '/api/v2/mlbbstalk', kind: 'special:mlbbstalk', label: '🎮 *MLBB Stalk:*', usage: '.kyiomlbbstalk <userId> <zoneId> (contoh: .kyiomlbbstalk 12345678 2001)' },
  { cmd: 'kyioigstalk2', path: '/api/v2/info/igstalk-v2', kind: 'kv', params: (t) => ({ username: t }), label: '📸 *Instagram:*', usage: '.kyioigstalk2 <username>' },
  { cmd: 'kyioigstalk3', path: '/api/v2/info/igstalk-v3', kind: 'kv', params: (t) => ({ username: t }), label: '📸 *Instagram:*', usage: '.kyioigstalk3 <username>' },
  { cmd: 'kyiogempa', path: '/api/v2/bmkg', kind: 'special:gempa', params: 'none', label: '🌋 *Gempa Terkini (BMKG):*' },
  { cmd: 'kyioiplookup', path: '/api/v2/iplookup', kind: 'kv', params: (t) => ({ ip: t }), label: '🌐 *IP Lookup:*', usage: '.kyioiplookup <ip> (contoh: .kyioiplookup 8.8.8.8)' },
  { cmd: 'kyiojsonplaceholder', path: '/api/v2/info/placeholder', kind: 'list', params: (t) => ({ resource: t }), label: '🧪 *JSONPlaceholder: ' },
  { cmd: 'kyioigprofile', path: '/api/v2/info/ig-profile', kind: 'kv', params: (t) => ({ username: t }), label: '📸 *Profil IG:*', usage: '.kyioigprofile <username>' },
  { cmd: 'kyiotwstalk', path: '/api/v2/info/twitter-stalk', kind: 'kv', params: (t) => ({ username: t }), label: '🐦 *Twitter:*', usage: '.kyiotwstalk <username>' },
  { cmd: 'kyioiplookup2', path: '/api/v2/info/ip-lookup', kind: 'kv', params: (t) => ({ ip: t }), label: '🌐 *IP Lookup:*', usage: '.kyioiplookup2 <ip> (contoh: .kyioiplookup2 8.8.8.8)' },
  { cmd: 'kyiowayback', path: '/api/v2/info/wayback', kind: 'special:wayback', params: (t) => ({ url: t }), label: '🕰️ *Wayback Machine:*', usage: '.kyiowayback <url> (contoh: .kyiowayback https://example.com)' },
  // --- klaster 2855: berita (tanpa umbrella; kyionews adalah endpoint nyata) ---
  { cmd: 'kyiojagatplay', path: '/api/v2/jagatplay', kind: 'news', params: 'none', label: '📰 *JagatPlay:*' },
  { cmd: 'kyioantara', path: '/api/v2/search/antara', kind: 'news', params: 'none', label: '📰 *Antara:*' },
  { cmd: 'kyiocnbc', path: '/api/v2/search/cnbc', kind: 'news', params: 'none', label: '📰 *CNBC:*' },
  { cmd: 'kyiocnn', path: '/api/v2/search/cnn', kind: 'news', params: 'none', label: '📰 *CNN:*' },
  { cmd: 'kyiokompas', path: '/api/v2/search/kompas', kind: 'news', params: 'none', label: '📰 *Kompas:*' },
  { cmd: 'kyiokuburaya', path: '/api/v2/search/kuburaya', kind: 'news', params: 'none', label: '📰 *Kubu Raya:*' },
  { cmd: 'kyionatgeo', path: '/api/v2/search/natgeo', kind: 'news', params: 'none', label: '📰 *NatGeo:*' },
  { cmd: 'kyionews', path: '/api/v2/news/all', kind: 'news', params: 'none', label: '📰 *Berita:*' },
  { cmd: 'kyionewsdetail', path: '/api/v2/search/news-detail', kind: 'special:newsdetail', params: (t) => ({ url: t }), label: '📰 *Detail Berita:*', usage: '.kyionewsdetail <url berita>' },
  { cmd: 'kyiopontianakinfo', path: '/api/v2/news/pontianakinfo', kind: 'news', params: 'none', label: '📰 *Pontianak Info:*' },
  { cmd: 'kyiohackernews', path: '/api/v2/news/hackernews', kind: 'news', params: 'none', label: '📰 *Hacker News:*' }
]
const BY_CMD = Object.fromEntries(TABLE.map((e) => [e.cmd, e]))
const COMMANDS = [...TABLE.map((e) => e.cmd), 'kyiosearch', 'kyioinfo']
const HELP_SEARCH = '🔍 *Kyio Search (2849)*\n\n' + TABLE.slice(0, 39).map((e) => `• ${e.cmd}`).join('\n') + '\n\nPakai: .<command> <kata kunci>'
const HELP_INFO = 'ℹ️ *Kyio Info (2852)*\n\n' + TABLE.slice(39, 51).map((e) => `• ${e.cmd}${e.usage ? ' — ' + e.usage.replace(/^\./, '.') : ''}`).join('\n') + '\n\n• kyiogempa & kyiosipongi tanpa argumen.'

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kbb': 'kyiomlbb', 'kbs': 'kyiotwitterjobs', 'kch': 'kyiobluearchivesearch', 'kex': 'kyiomangadex', 'kgi': 'kyiosipongi', 'kh2': 'kyioytsearch2', 'kh3': 'kyioytsearch3', 'ki2': 'kyiokbbi2', 'kic': 'kyioytmusic', 'kk2': 'kyioigstalk2', 'kk3': 'kyioigstalk3', 'kle': 'kyioigprofile', 'klk': 'kyiomlbbstalk', 'klo': 'kyiomelolo', 'kly': 'kyiobrainly', 'knn': 'kyiocnn', 'kns': 'kyiowebtoons', 'kow': 'kyiostackoverflow', 'kp2': 'kyioiplookup2', 'kpa': 'kyiogempa', 'kup': 'kyioiplookup', 'kycd': 'kyioacode', 'kycn': 'kyiocnbc', 'kygr': 'kyioigreels', 'kygs': 'kyiogsmarena', 'kyhc': 'kyiohackernews', 'kyhg': 'kyiohuggingface', 'kyia': 'kyiotokopedia', 'kyih': 'kyiostickerlysearch', 'kyik': 'kyiotwstalk', 'kyjb': 'kyiojobstreet', 'kyjg': 'kyiojagatplay', 'kyjs': 'kyiojsonplaceholder', 'kykb': 'kyiokbbi', 'kykm': 'kyiokompas', 'kylk': 'kyioloker', 'kyly': 'kyiolyrics', 'kynf': 'kyioinfo', 'kynp': 'kyionpm', 'kyns': 'kyioonesearch', 'kynt': 'kyioantara', 'kynw': 'kyionews', 'kypk': 'kyioapkpure', 'kypl': 'kyioplaystore', 'kypx': 'kyiopixiv2', 'kysc': 'kyioscribd', 'kysr': 'kyiosearch', 'kytm': 'kyiotmdb', 'kywb': 'kyiowebai', 'kywk': 'kyiowikipedia2', 'kywy': 'kyiowayback' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { sock, text = '', command = '', usedPrefix: p = '.' } = ctx
  const q = String(text || '').trim()
  if (command === 'kyiosearch') return m.reply(HELP_SEARCH)
  if (command === 'kyioinfo') return m.reply(HELP_INFO)
  const entry = BY_CMD[command]
  if (!entry) return m.reply(`Perintah Kyio "${command}" tidak dikenal. Coba ${p}kyiosearch atau ${p}kyioinfo.`)
  const needsArg = entry.params !== 'none' && !entry.kind.startsWith('special:gempa')
  if (needsArg && !q) return m.reply(entry.usage ? `Contoh: ${entry.usage}` : `Contoh: ${p}${command} <kata kunci>`)
  try {
    // mlbb/mlbbstalk butuh 2 argumen (id + server) — fetch dilakukan di dalam case, bukan di sini.
    const skipFetch = entry.kind === 'special:mlbb' || entry.kind === 'special:mlbbstalk'
    const params = typeof entry.params === 'function' ? entry.params(q) : entry.params === 'none' ? {} : { q }
    const res = skipFetch ? null : await kyio(entry.path, params)
    switch (entry.kind) {
      case 'lyrics': {
        const title = res?.title || q
        const lyrics = res?.lyrics || res?.lirik || ''
        if (!lyrics) return m.reply(`Lirik "${q}" tidak ditemukan.`)
        return m.reply(`🎵 *${title}*\n\n${String(lyrics).slice(0, 3500)}\n\nSumber: Kyio`)
      }
      case 'answer': {
        const ans = res?.answer || res?.result || ''
        if (!ans) return m.reply(`Tidak ada jawaban untuk "${q}".`)
        return m.reply(`🤖 *${q}*\n\n${String(ans).slice(0, 3500)}\n\nSumber: Kyio`)
      }
      case 'kbbi': {
        const word = res?.word || res?.title || q
        const arti = Array.isArray(res?.arti) ? res.arti : (res?.meanings || [])
        const url = res?.url || ''
        if (!arti.length && !res?.word && !res?.title) return m.reply(`Kata "${q}" tidak ditemukan di KBBI.`)
        return m.reply(`📖 *KBBI: ${word}*\n\n${arti.map((a, i) => `${i + 1}. ${stripTags(a)}`).join('\n')}${url ? `\n\n${url}` : ''}\n\nSumber: Kyio`)
      }
      case 'kv': return m.reply(renderKV(entry.label, res))
      case 'news': return m.reply(renderList(entry.label, res, 6))
      case 'special:gempa': {
        const g = res || {}
        if (!g.waktu && !g.wilayah) return m.reply('Data gempa tidak tersedia saat ini.')
        return m.reply(`🌋 *Gempa Terkini (BMKG)*\n\n• Waktu: ${g.waktu || '-'}\n• Lintang: ${g.lintang || '-'}\n• Bujur: ${g.bujur || '-'}\n• Magnitudo: ${g.magnitudo || g.mag || '-'}\n• Kedalaman: ${g.kedalaman || '-'}\n• Wilayah: ${g.wilayah || '-'}\n• Potensi: ${g.potensi || '-'}\n\nSumber: BMKG via Kyio`)
      }
      case 'special:wayback': {
        if (!res?.available && !res?.archive_url) return m.reply(`Tidak ada arsip Wayback untuk "${q}".`)
        return m.reply(`🕰️ *Wayback Machine*\n\n• URL asli: ${res.original_url || q}\n• Status: ${res.status || '-'}\n• Tersedia: ${res.available ? 'Ya' : 'Tidak'}\n• Arsip: ${res.archive_url || '-'}\n\nSumber: Kyio`)
      }
      case 'special:newsdetail': {
        const title = res?.title || ''
        const content = res?.content || res?.body || ''
        if (!content) return m.reply(`Detail berita untuk "${q}" tidak ditemukan.`)
        return m.reply(`📰 *${title || 'Detail Berita'}*\n\n${String(content).slice(0, 3500)}\n\nSumber: Kyio`)
      }
      case 'special:mlbb': {
        const parts = q.split(/\s+/)
        if (parts.length < 2) return m.reply(entry.usage)
        const r2 = await kyio(entry.path, { id: parts[0], server: parts[1] })
        return m.reply(renderKV(entry.label, r2))
      }
      case 'special:mlbbstalk': {
        const parts = q.split(/\s+/)
        if (parts.length < 2) return m.reply(entry.usage)
        const r2 = await kyio(entry.path, { userId: parts[0], zoneId: parts[1] })
        if (r2?.status === false && r2?.message) return m.reply(`🎮 *MLBB Stalk*\n\n${r2.message}`)
        return m.reply(renderKV(entry.label, r2))
      }
      default: return m.reply(renderList(entry.label + (q ? `"${q}"*` : '*'), res, 6))
    }
  } catch (e) {
    return m.reply(`❌ ${entry.cmd} gagal: ${String(e?.message || e).slice(0, 300)}`)
  }
}

const config = {
  name: 'kyioSearch',
  alias: [...COMMANDS.slice(), 'kyns', 'kch', 'kypx', 'kex', 'kyih', 'klo', 'kypk', 'kypl', 'kysc', 'kykb', 'ki2', 'kow', 'kygs', 'kytm', 'kyjb', 'kynp', 'kywk', 'kycd', 'kylk', 'kyly', 'kygr', 'kywb', 'kyhg', 'kns', 'kyia', 'kic', 'kh2', 'kh3', 'kbs', 'kly', 'kgi', 'kbb', 'klk', 'kk2', 'kk3', 'kpa', 'kup', 'kyjs', 'kle', 'kyik', 'kp2', 'kywy', 'kyjg', 'kynt', 'kycn', 'knn', 'kykm', 'kynw', 'kyhc', 'kysr', 'kynf'],
  category: 'search',
  description: 'Pencarian & info via API publik Kyio (tanpa key): web, kamus, lirik, lowongan, berita, stalk, gempa, IP',
  usage: '.kyiosearch | .kyioinfo | .kyio<layanan> <kata kunci>'
}
handler.command = [...COMMANDS, "kbb", "kbs", "kch", "kex", "kgi", "kh2", "kh3", "ki2", "kic", "kk2", "kk3", "kle", "klk", "klo", "kly", "knn", "kns", "kow", "kp2", "kpa", "kup", "kycd", "kycn", "kygr", "kygs", "kyhc", "kyhg", "kyia", "kyih", "kyik", "kyjb", "kyjg", "kyjs", "kykb", "kykm", "kylk", "kyly", "kynf", "kynp", "kyns", "kynt", "kynw", "kypk", "kypl", "kypx", "kysc", "kysr", "kytm", "kywb", "kywk", "kywy"]
handler.help = ['kyiosearch', 'kyioinfo', 'kyioonesearch', 'kyiokbbi', 'kyiolyrics', 'kyionews', 'kyiogempa', 'kyioiplookup']
handler.tags = ['search', 'info', 'kyio']
module.exports = handler