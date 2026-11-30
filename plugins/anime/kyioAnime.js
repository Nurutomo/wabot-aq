// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-kyioAnime.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-kyioAnime.js
'use strict'

// rara-searchAnime-kyioAnime.js
// Rewrite klaster 3861 (Rara-AI) — anime via API publik Kyio (api.kyio.web.id, tanpa key).
// Ditulis dari perilaku (probe endpoint dari VPS 2026-11-29), bukan salinan kode Rara-AI.
// KEAMANAN: semua gambar Danbooru difilter rating SAFE saja (rating 's'/'g'; 'q'/'e' dibuang).
//   Konachan via Kyio mati (500 "Konachan API error: Forbidden") — gambar safe sudah dicover
//   file rara-searchAnime-animeReact.js (konachan rating:safe langsung).
// Probe 2026-11-29: danbooru/danborupopular/danborurandom/animequote/character/myanimelist/
//   waifugallery/tracemoe/animewallpaper = 200 dengan hasil nyata. tracemoe via Kyio butuh URL;
//   bila user membalas gambar, dipakai trace.moe langsung (API publik tanpa key, pola sama
//   seperti .lens di rara-searchAnime-search.js).
// DITOLAK dari klaster ini (tidak ada di handler.command):
//   - Streaming bajakan: kyiolk21, kyiootakudesu, kyioanimeindo, kyiodonghub (400 butuh 'action'),
//     kyioklikxximovie
//   - Scanlation: kyioshinigami (+detail/chapter, 400 butuh 'id'), kyioluvyaa (500 Komiku 403),
//     kyiosakuranovel (403)
//   - Premium Kyio (403 PREMIUM_REQUIRED): kyiokucing
//   - Upstream rusak (500 PLUGIN_ERROR): kyiokonachan (Konachan API error: Forbidden)
const axios = require('axios')

const KYIO = 'https://api.kyio.web.id'
const TRACE_MOE = 'https://api.trace.moe/search'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
const short = (s, n = 200) => { const t = stripTags(s); return t.length > n ? t.slice(0, n) + '…' : t }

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

async function fetchImage(url) {
  const r = await axios.get(url, { timeout: 30000, responseType: 'arraybuffer', headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('Gambar HTTP ' + r.status)
  const buf = Buffer.from(r.data)
  const ct = String(r.headers['content-type'] || '')
  if (!ct.startsWith('image/') || buf.length < 1024) throw new Error('Bukan gambar valid (' + ct + ', ' + buf.length + ' byte)')
  return buf
}
// Danbooru: hanya rating safe ('s'/'g'). Post Kyio: {rating, urls:{original,large,preview}, tags:{general:[...]}}.
function safeDanbooruPost(posts) {
  const arr = Array.isArray(posts) ? posts : (posts ? [posts] : [])
  return arr.find((p) => p && (p.rating === 's' || p.rating === 'g') && danbooruImageUrl(p))
}
function danbooruImageUrl(p) {
  if (!p) return ''
  return p.urls?.large || p.urls?.original || p.urls?.preview || p.file_url || p.large_file_url || p.preview_file_url || ''
}
function danbooruTags(p) {
  const g = p?.tags?.general
  if (Array.isArray(g)) return g.slice(0, 8).join(', ')
  return String(p?.tag_string || p?.tag_string_general || '').split(' ').filter(Boolean).slice(0, 8).join(', ')
}
// Kirim gambar Danbooru; CDN donmai diblokir Cloudflare dari VPS (403, dites 2026-11-29) —
// bila unduhan gagal, kirim tautan langsung sebagai teks agar perintah tetap berguna.
async function sendDanbooruPost(m, sock, post, title) {
  const url = danbooruImageUrl(post)
  const tags = danbooruTags(post)
  const page = post?.id ? `https://danbooru.donmai.us/posts/${post.id}` : ''
  try {
    const buf = await fetchImage(url)
    await sock.sendMessage(m.chat, { image: buf, caption: `🖼️ *${title} (safe)*\n${tags ? 'Tag: ' + tags : ''}${page ? '\n' + page : ''}\nSumber: Kyio` }, { quoted: m })
  } catch (e) {
    await m.reply(`🖼️ *${title} (safe)*\n${tags ? 'Tag: ' + tags + '\n' : ''}Gambar: ${url}${page ? `\nPost: ${page}` : ''}\n(CDN Danbooru diblokir dari server — buka tautan di atas.)\n\nSumber: Kyio`)
  }
  return true
}

const COMMANDS = ['kyiodanbooru', 'kyiodanborupopular', 'kyiodanborurandom', 'kyioanimequote', 'kyiocharacter', 'kyiomyanimelist', 'kyiowaifugallery', 'kyiotracemoe', 'kyioanimewallpaper', 'kyiomovie']
const HELP = '🎌 *Kyio Anime (3861)*\n\n• kyiodanbooru <tag> — gambar Danbooru (SAFE saja)\n• kyiodanborupopular — gambar Danbooru populer (SAFE saja)\n• kyiodanborurandom — gambar Danbooru acak (SAFE saja)\n• kyioanimequote — kutipan anime acak\n• kyiocharacter <nama> — info karakter anime\n• kyiomyanimelist <judul> — cari di MyAnimeList\n• kyiowaifugallery [tag] — gambar waifu (nekos.life)\n• kyiotracemoe <url gambar> — cari asal screenshot anime (atau balas gambar)\n• kyioanimewallpaper [tipe] — wallpaper anime\n\nStreaming bajakan & scanlation tidak disertakan.'

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ker': 'kyiocharacter', 'koe': 'kyiotracemoe', 'kte': 'kyioanimequote', 'kyim': 'kyiodanborurandom', 'kyir': 'kyiodanborupopular', 'kymv': 'kyiomovie', 'kymy': 'kyiomyanimelist', 'kyu': 'kyiodanbooru', 'kyw': 'kyiowaifugallery' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { sock, text = '', command = '', usedPrefix: p = '.' } = ctx
  const q = String(text || '').trim()
  try {
    if (command === 'kyiomovie') return m.reply(HELP)
    if (command === 'kyiodanbooru') {
      if (!q) return m.reply(`Contoh: ${p}kyiodanbooru cat`)
      const res = await kyio('/api/v2/search/danbooru', { q: q + ' rating:safe' })
      const post = safeDanbooruPost(res)
      if (!post) return m.reply(`Gambar safe untuk "${q}" tidak ditemukan di Danbooru.`)
      return sendDanbooruPost(m, sock, post, `Danbooru (safe): ${q}`)
    }
    if (command === 'kyiodanborupopular' || command === 'kyiodanborurandom') {
      const path = command === 'kyiodanborupopular' ? '/api/v2/search/danbooru-popular' : '/api/v2/search/danbooru-random'
      const res = await kyio(path, {})
      const post = safeDanbooruPost(res)
      if (!post) return m.reply('Tidak ada gambar safe saat ini, coba lagi.')
      return sendDanbooruPost(m, sock, post, `Danbooru ${command === 'kyiodanborupopular' ? 'Populer' : 'Acak'} (safe)`)
    }
    if (command === 'kyioanimequote') {
      const res = await kyio('/api/v2/quotes/anime', {})
      const quote = res?.quote || res?.quotes || ''
      if (!quote && !res?.character) return m.reply('Kutipan anime tidak tersedia saat ini.')
      return m.reply(`💬 *Kutipan Anime*\n\n"${String(quote || res?.text || '').slice(0, 1000)}"\n— ${res?.character || '?'} (${res?.anime || '?'})\n\nSumber: Kyio`)
    }
    if (command === 'kyiocharacter') {
      if (!q) return m.reply(`Contoh: ${p}kyiocharacter naruto`)
      const res = await kyio('/api/v2/character', { q })
      const arr = Array.isArray(res) ? res : (res ? [res] : [])
      if (!arr.length) return m.reply(`Karakter "${q}" tidak ditemukan.`)
      const lines = arr.slice(0, 5).map((c, i) => {
        const name = c.name || c.title || '(tanpa nama)'
        const kanji = c.name_kanji ? ` (${c.name_kanji})` : ''
        const nick = Array.isArray(c.nicknames) && c.nicknames.length ? `\n   Nama lain: ${c.nicknames.slice(0, 3).join(', ')}` : ''
        const about = c.about ? `\n   ${short(c.about, 180)}` : ''
        const url = c.url || (c.mal_id ? `https://myanimelist.net/character/${c.mal_id}` : '')
        return `${i + 1}. *${name}*${kanji}${nick}${about}${url ? `\n   ${url}` : ''}`
      })
      return m.reply(`👤 *Karakter: "${q}"*\n\n${lines.join('\n\n')}\n\nSumber: Kyio`)
    }
    if (command === 'kyiomyanimelist') {
      if (!q) return m.reply(`Contoh: ${p}kyiomyanimelist naruto`)
      const res = await kyio('/api/v2/myanimelist', { q })
      const arr = Array.isArray(res) ? res : (res ? [res] : [])
      if (!arr.length) return m.reply(`Anime "${q}" tidak ditemukan di MyAnimeList.`)
      const lines = arr.slice(0, 6).map((a, i) => {
        const title = a.title || a.name || '(tanpa judul)'
        const info = [a.type, a.episodes ? `${a.episodes} ep` : '', a.score ? `⭐ ${a.score}` : ''].filter(Boolean).join(' • ')
        const url = a.url || ''
        return `${i + 1}. *${title}*${info ? ` — ${info}` : ''}${url ? `\n   ${url}` : ''}`
      })
      return m.reply(`🎌 *MyAnimeList: "${q}"*\n\n${lines.join('\n\n')}\n\nSumber: Kyio`)
    }
    if (command === 'kyiowaifugallery') {
      const tag = q || 'waifu'
      const res = await kyio('/api/v2/anime/waifu-gallery', { q: tag })
      const url = res?.url || res?.image || res?.file_url || (Array.isArray(res) ? res[0]?.url : '')
      if (!url) return m.reply(`Gambar waifu "${tag}" tidak ditemukan.`)
      const buf = await fetchImage(url)
      await sock.sendMessage(m.chat, { image: buf, caption: `🌸 *Waifu: ${tag}*\nSumber: ${res?.provider || 'Kyio'}` }, { quoted: m })
      return true
    }
    if (command === 'kyiotracemoe') {
      const urlMatch = q.match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp|gif)/i)
      let data = null
      if (m.quoted && typeof m.quoted.download === 'function') {
        let buf = null
        try { buf = await m.quoted.download() } catch {}
        if (buf) {
          const fd = new FormData()
          fd.append('image', new Blob([buf]), 'shot.jpg')
          const r = await axios.post(TRACE_MOE + '?anilistInfo', fd, { timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
          if (r.status !== 200) throw new Error('trace.moe HTTP ' + r.status)
          data = r.data
        }
      }
      if (!data) {
        if (!urlMatch) return m.reply(`Balas sebuah gambar dengan ${p}kyiotracemoe, atau sertakan URL gambar (jpg/png/webp).\nContoh: ${p}kyiotracemoe https://contoh.com/shot.jpg`)
        const res = await kyio('/api/v2/tracemoe', { url: urlMatch[0] })
        data = { result: Array.isArray(res) ? res : (res?.result || []) }
      }
      const results = (data?.result || []).filter((x) => x.similarity > 0.7).slice(0, 3)
      if (!results.length) return m.reply('🔍 Gambar ini tidak dikenali sebagai adegan anime (similarity < 70%). Coba screenshot lain yang lebih jelas.')
      const lines = results.map((x) => {
        const info = x.anilist || {}
        const title = info.title?.english || info.title?.romaji || info.title?.native || 'Anime'
        return `• *${title}* — kemiripan ${(x.similarity * 100).toFixed(1)}%\n  Episode ${x.episode || '?'} • ${info.isAdult ? 'Dewasa' : 'Semua umur'}${info.genres?.length ? ` • ${info.genres.slice(0, 3).join(', ')}` : ''}\n  AniList: https://anilist.co/anime/${x.anilist?.id || ''}`
      })
      return m.reply(`🔍 *Asal Gambar (trace.moe)*\n\n${lines.join('\n\n')}`)
    }
    if (command === 'kyioanimewallpaper') {
      const type = q || 'anime'
      const res = await kyio('/api/v2/anime/wallpaper', { type })
      const arr = Array.isArray(res) ? res : (res ? [res] : [])
      const first = arr.find((w) => w?.url || w?.image || w?.file_url)
      const url = first ? (first.url || first.image || first.file_url) : ''
      if (!url) return m.reply(`Wallpaper "${type}" tidak ditemukan.`)
      const buf = await fetchImage(url)
      await sock.sendMessage(m.chat, { image: buf, caption: `🖼️ *Wallpaper: ${first.title || type}*\nSumber: Kyio` }, { quoted: m })
      return true
    }
    return m.reply(`Perintah Kyio Anime "${command}" tidak dikenal. Coba ${p}kyiomovie.`)
  } catch (e) {
    return m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 300)}`)
  }
}

const config = {
  name: 'kyioAnime',
  alias: [...COMMANDS.slice(), 'kyu', 'kyir', 'kyim', 'kte', 'ker', 'kymy', 'kyw', 'koe', 'kymv'],
  category: 'anime',
  description: 'Anime via API publik Kyio (tanpa key): Danbooru safe-only, kutipan, karakter, MyAnimeList, waifu, trace.moe, wallpaper',
  usage: '.kyiomovie | .kyiodanbooru <tag> | .kyioanimequote | .kyiotracemoe (balas gambar)'
}
handler.command = [...COMMANDS, "ker", "koe", "kte", "kyim", "kyir", "kymv", "kymy", "kyu", "kyw"]
handler.help = ['kyiomovie', 'kyiodanbooru', 'kyioanimequote', 'kyiocharacter', 'kyiomyanimelist', 'kyiotracemoe', 'kyioanimewallpaper']
handler.tags = ['anime', 'kyio']
module.exports = handler