// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-media.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-media.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-media.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: lirik (lirik2/lirikspotify/lirikv2), playspotify,
// playvideo, rawg, spotifyv2, ytv2, kitsu, animev2, prettygirl (.cecan),
// oneyoutube, movienotify.
// Implementasi ditulis dari nol memakai sumber publik tanpa key:
//  - lirik: api.lyrics.ovh + lrclib.net (lirik tersinkron, tanpa key)
//  - playspotify/spotifyv2: iTunes Search API (preview audio 30 dtk) + Spotify oEmbed
//  - playvideo/oneplay: Kyio ytdl/yt-play (pola rara-dl-kyio.js, free tier)
//  - rawg: Steam Store Search API (api.rawg.io butuh key — tidak dipakai)
//  - ytv2/oneyoutube/hololive: halaman hasil pencarian YouTube (HTML publik)
//  - kitsu: kitsu.io (tanpa key); animev2: AniList GraphQL (api.jikan.moe tidak
//    bisa dijangkau dari VPS — gagal DNS/timeout, dites 2026-11-29)
//  - cecan: randomuser.me (potret wanita acak, SFW)
//  - film: Kyio TMDB search + iTunes Top Movies RSS (tanpa key)
// Klaster 3033 (onepixiv) TIDAK ditulis ulang: butuh key onepunya (x-api-key) dan
// Pixiv tidak punya API publik; varian onepixiv18 juga NSFW -> status blocked.
// Langganan film mengikuti pola rara-toolsA-cryptoalert.js (in-memory, hilang restart).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const KYIO = 'https://api.kyio.web.id'

const config = {
  name: 'lirik2',
  alias: ['lirikspotify', 'lirikv2', 'playspotify', 'playvideo', 'rawg', 'spotifyv2', 'ytv2', 'kitsu', 'animev2', 'cecan', 'oneplay', 'oneyoutube', 'oneytmusic', 'oneyts', 'filminfo', 'filmnotify', 'movienotif', 'movienotify', 'lrk', 'lrkv', 'plys', 'plyv', 'sv2', 'nmv2', 'one', 'oney', 'nyt', 'film', 'flm', 'mov', 'movi'],
  category: 'search',
  description: 'Media: lirik lagu, preview Spotify, video YouTube, info game, anime (Kitsu/AniList), film',
  usage: '.lirik2 <artis - judul> | .playspotify <judul> | .playvideo <url/judul> | .rawg <game> | .spotifyv2 <url spotify> | .ytv2 <query> | .kitsu <anime> | .animev2 <anime> | .cecan | .filminfo <film>'
}

const filmSubs = [] // { chat, lastKey }
let filmTimer = null
let lastSock = null

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function fetchBuffer(url, maxMB = 64) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: maxMB * 1024 * 1024, maxBodyLength: maxMB * 1024 * 1024, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('unduh media HTTP ' + r.status)
  const buf = Buffer.from(r.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  return { buf, type: String(r.headers?.['content-type'] || '') }
}
const short = (s, n = 150) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t }
const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')

// ---------- lirik ----------
async function lyricsText(q) {
  let artist = '', title = q
  const m = String(q || '').split(/\s+-\s+/)
  if (m.length >= 2) { artist = m[0].trim(); title = m.slice(1).join(' - ').trim() }
  if (!title) throw new Error('contoh: .lirik2 Rick Astley - Never Gonna Give You Up')
  // 1) lrclib (lirik tersinkron + biasa)
  if (artist) {
    try {
      const d = await getJson(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`, 2)
      const plain = d?.plainLyrics || ''
      if (plain) return `🎵 *${d.trackName || title} — ${d.artistName || artist}*\n\n${plain.slice(0, 3500)}${plain.length > 3500 ? '\n\n...(dipotong)' : ''}`
    } catch {}
  }
  // 2) lyrics.ovh
  if (artist) {
    try {
      const d = await getJson(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`, 2)
      if (d?.lyrics) return `🎵 *${title} — ${artist}*\n\n${String(d.lyrics).slice(0, 3500)}`
    } catch {}
  }
  // 3) lrclib search (hanya judul)
  try {
    const d = await getJson(`https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}`, 2)
    const hit = (d || []).find((x) => x.plainLyrics)
    if (hit) return `🎵 *${hit.trackName} — ${hit.artistName}*\n\n${String(hit.plainLyrics).slice(0, 3500)}`
  } catch {}
  return `Lirik "${q}" tidak ditemukan. Coba format: .lirik2 <artis - judul>`
}

// ---------- spotify / itunes ----------
async function itunesSearch(term, media = 'music', limit = 3) {
  const d = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=${media}&limit=${limit}&country=ID`, 2)
  return d?.results || []
}
async function playSpotifyText(m, sock, q) {
  if (!q) throw new Error('contoh: .playspotify never gonna give you up')
  const results = await itunesSearch(q, 'music', 3)
  const hit = results.find((r) => r.previewUrl) || results[0]
  if (!hit) return `Lagu "${q}" tidak ditemukan.`
  const info = `🎵 *${hit.trackName} — ${hit.artistName}*\nAlbum: ${hit.collectionName || '-'}\nDurasi preview: 30 detik\nSpotify: https://open.spotify.com/search/${encodeURIComponent(hit.trackName + ' ' + hit.artistName)}`
  if (hit.previewUrl && sock && typeof sock.sendMessage === 'function') {
    try {
      const { buf } = await fetchBuffer(hit.previewUrl, 10)
      await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mp4', fileName: `${hit.trackName}.m4a` }, { quoted: m })
      await m.reply(info + '\n\n(Preview 30 detik dari iTunes — lagu penuh ada di Spotify.)')
      return
    } catch {}
  }
  await m.reply(info + `\nPreview: ${hit.previewUrl || '-'}`)
}
async function spotifyV2Text(url) {
  if (!isUrl(url) || !/open\.spotify\.com\/track\//i.test(url)) throw new Error('contoh: .spotifyv2 <url track Spotify>')
  const d = await getJson('https://open.spotify.com/oembed?url=' + encodeURIComponent(url), 2)
  const title = d?.title || ''
  const [track, artist] = title.includes(' - ') ? [title.split(' - ')[0], title.split(' - ').slice(1).join(' - ')] : [title, '']
  let extra = ''
  if (track) {
    try {
      const results = await itunesSearch(track + (artist ? ' ' + artist : ''), 'music', 1)
      const hit = results[0]
      if (hit?.previewUrl) extra = `\nPreview 30 detik: ${hit.previewUrl}`
    } catch {}
  }
  return `🎵 *Spotify Track*\n\n${title}\n${d?.author_name ? 'Oleh: ' + d.author_name + '\n' : ''}Link: ${url}${extra}`
}

// ---------- youtube ----------
function parseYtSearch(html) {
  const videos = []
  const chunks = String(html || '').split('"videoRenderer":')
  for (const c of chunks.slice(1)) {
    const vid = c.match(/"videoId":"([\w-]{11})"/)
    if (!vid) continue
    const title = c.match(/"title":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    const channel = c.match(/"longBylineText":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    const views = c.match(/"viewCountText":\s*\{\s*"simpleText":"([^"]+)"/)
    videos.push({ id: vid[1], title: title ? title[1].replace(/\\"/g, '"') : '(tanpa judul)', channel: channel ? channel[1] : '', views: views ? views[1] : '' })
    if (videos.length >= 7) break
  }
  return videos
}
async function ytSearchText(q) {
  const html = await getText('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&hl=en')
  const videos = parseYtSearch(html)
  if (!videos.length) throw new Error('hasil YouTube tidak ditemukan')
  return videos.map((v, i) => `${i + 1}. ${v.title}\n   ${v.channel ? v.channel + ' • ' : ''}${v.views ? v.views + '\n   ' : ''}https://youtu.be/${v.id}`).join('\n\n')
}
async function getText(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 || r.status === 202) return String(r.data || '')
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
function kyioMediaUrl(d) {
  const find = (o, depth = 0) => {
    if (!o || depth > 4) return null
    if (typeof o === 'string' && isUrl(o) && !/tiktok\.com|youtu\.?be|youtube\.com|instagram\.com|spotify\.com/i.test(o)) return o
    if (Array.isArray(o)) { for (const v of o) { const f = find(v, depth + 1); if (f) return f } return null }
    if (typeof o === 'object') {
      for (const k of ['download_url', 'downloadUrl', 'audio', 'video', 'url', 'link', 'download', 'stream_url', 'file']) {
        if (typeof o[k] === 'string' && isUrl(o[k])) return o[k]
      }
      for (const v of Object.values(o)) { const f = find(v, depth + 1); if (f) return f }
    }
    return null
  }
  return find(d?.result ?? d?.data ?? d)
}
async function playVideoText(m, sock, q) {
  if (!q) throw new Error('contoh: .playvideo <url YouTube> atau <judul video>')
  let url = q
  if (!isUrl(q)) {
    // cari dulu via halaman YouTube
    const html = await getText('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&hl=en')
    const videos = parseYtSearch(html)
    if (!videos.length) throw new Error('video tidak ditemukan')
    url = 'https://youtu.be/' + videos[0].id
  }
  const d = await getJson(`${KYIO}/api/v2/ytdl?url=${encodeURIComponent(url)}`, 2)
  const media = kyioMediaUrl(d)
  if (!media) throw new Error('server unduhan tidak mengembalikan link video')
  if (sock && typeof sock.sendMessage === 'function') {
    try {
      const { buf } = await fetchBuffer(media, 64)
      await sock.sendMessage(m.chat, { video: buf, caption: `🎬 ${url}` }, { quoted: m })
      return
    } catch (e) {
      await m.reply(`Video terlalu besar / gagal diunduh — ini linknya:\n${media}`)
      return
    }
  }
  await m.reply(`🎬 Video: ${media}`)
}
async function onePlayText(m, sock, q) {
  if (!q) throw new Error('contoh: .oneplay never gonna give you up')
  const d = await getJson(`${KYIO}/api/v2/dl/yt-play?q=${encodeURIComponent(q)}`, 2)
  const media = kyioMediaUrl(d)
  if (!media) throw new Error('server unduhan tidak mengembalikan link audio')
  if (sock && typeof sock.sendMessage === 'function') {
    try {
      const { buf } = await fetchBuffer(media, 32)
      await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', fileName: 'audio.mp3' }, { quoted: m })
      await m.reply(`🎵 Memutar: ${q}`)
      return
    } catch {}
  }
  await m.reply(`🎵 Audio: ${media}`)
}

// ---------- game / anime ----------
async function rawgText(q) {
  if (!q) throw new Error('contoh: .rawg elden ring')
  const d = await getJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=ID`, 2)
  const items = (d?.items || []).slice(0, 5)
  if (!items.length) return `Game "${q}" tidak ditemukan di Steam.`
  const lines = items.map((g, i) => `${i + 1}. ${g.name}${g.price?.final ? ` — ${g.price.final_formatted || 'Rp' + (g.price.final / 100)}` : ' — gratis / harga tidak tercantum'}\n   https://store.steampowered.com/app/${g.id}/`)
  return `🎮 *Game: ${q} (Steam)*\n\n${lines.join('\n\n')}`
}
async function kitsuText(q) {
  if (!q) throw new Error('contoh: .kitsu naruto')
  const d = await getJson(`https://kitsu.io/api/edge/anime?filter%5Btext%5D=${encodeURIComponent(q)}&page%5Blimit%5D=3`, 2)
  const items = d?.data || []
  if (!items.length) return `Anime "${q}" tidak ditemukan di Kitsu.`
  const lines = items.map((a) => {
    const at = a.attributes || {}
    const title = at.titles?.en || at.titles?.en_jp || at.canonicalTitle || '?'
    return `• *${title}* (${at.startDate ? String(at.startDate).slice(0, 4) : '?'}) — ⭐ ${at.averageRating || '?'}/100\n  ${short(at.synopsis || '', 250)}\n  Episode: ${at.episodeCount || '?'} • Status: ${at.status || '?'}`
  })
  return `🎌 *Anime: ${q} (Kitsu)*\n\n${lines.join('\n\n')}`
}
async function animeV2Text(q) {
  if (!q) throw new Error('contoh: .animev2 naruto')
  const body = { query: 'query ($s: String) { Page(page: 1, perPage: 3) { media(search: $s, type: ANIME) { title { romaji english } startDate { year } episodes averageScore genres description } } }', variables: { s: q } }
  let d
  try {
    const r = await axios.post('https://graphql.anilist.co', body, { timeout: 25000, headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, validateStatus: () => true })
    if (r.status !== 200) throw new Error('AniList HTTP ' + r.status)
    d = r.data
  } catch (e) { throw new Error('AniList gagal: ' + String(e?.message || e).slice(0, 100)) }
  const items = d?.data?.Page?.media || []
  if (!items.length) return `Anime "${q}" tidak ditemukan di AniList.`
  const lines = items.map((a) => {
    const title = a.title?.english || a.title?.romaji || '?'
    return `• *${title}* (${a.startDate?.year || '?'}) — ⭐ ${a.averageScore ? (a.averageScore / 10).toFixed(1) : '?'}/10\n  ${short((a.description || '').replace(/<[^>]+>/g, ''), 250)}\n  Episode: ${a.episodes || '?'} • ${(a.genres || []).slice(0, 4).join(', ')}`
  })
  return `🎌 *Anime: ${q} (AniList)*\n\n${lines.join('\n\n')}`
}
async function cecanText(m, sock) {
  const d = await getJson('https://randomuser.me/api/?gender=female&results=1', 2)
  const u = (d?.results || [])[0]
  const img = u?.picture?.large
  if (!img) throw new Error('gagal mengambil foto')
  const caption = `🌸 *Cecan*\n\n${u.name?.first || ''} ${u.name?.last || ''} — ${u.location?.country || ''}`
  if (sock && typeof sock.sendMessage === 'function') {
    try {
      const { buf } = await fetchBuffer(img, 5)
      await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
      return
    } catch {}
  }
  await m.reply(caption + `\n${img}`)
}

// ---------- film ----------
async function filmInfoText(q) {
  if (!q) throw new Error('contoh: .filminfo inception')
  try {
    const d = await getJson(`${KYIO}/api/v2/search/tmdb-movie?q=${encodeURIComponent(q)}`, 2)
    const res = d?.result ?? d?.data ?? d
    const arr = Array.isArray(res) ? res : (res?.results || [])
    if (Array.isArray(arr) && arr.length) {
      const lines = arr.slice(0, 5).map((f, i) => {
        const title = f.title || f.name || '?'
        return `${i + 1}. *${title}* (${f.release_date ? String(f.release_date).slice(0, 4) : f.year || '?'}) — ⭐ ${f.vote_average || f.rating || '?'}\n   ${short(f.overview || f.description || '', 200)}`
      })
      return `🎬 *Film: ${q} (TMDB via Kyio)*\n\n${lines.join('\n\n')}`
    }
  } catch {}
  const results = await itunesSearch(q, 'movie', 5)
  if (!results.length) return `Film "${q}" tidak ditemukan.`
  const lines = results.map((f, i) => `${i + 1}. *${f.trackName}* (${f.releaseDate ? String(f.releaseDate).slice(0, 4) : '?'}) — ${f.primaryGenreName || ''}\n   ${short(f.longDescription || f.shortDescription || '', 200)}\n   ${f.trackViewUrl || ''}`)
  return `🎬 *Film: ${q} (iTunes)*\n\n${lines.join('\n\n')}`
}
async function topMovies() {
  const d = await getJson('https://itunes.apple.com/id/rss/topmovies/limit=10/json', 2)
  const entries = d?.feed?.entry || []
  return entries.map((e) => ({ title: e['im:name']?.label || '', link: e.link?.[0]?.attributes?.href || '' }))
}
function startFilmTimer() {
  if (filmTimer) return
  filmTimer = setInterval(async () => {
    if (!filmSubs.length || !lastSock) return
    try {
      const movies = await topMovies()
      const key = movies.slice(0, 3).map((x) => x.title).join('|')
      for (const s of filmSubs) {
        if (s.lastKey && s.lastKey !== key) {
          try { await lastSock.sendMessage(s.chat, { text: `🎬 *Film Populer Minggu Ini (iTunes)*\n\n${movies.slice(0, 5).map((x, i) => `${i + 1}. ${x.title}`).join('\n')}` }) } catch {}
        }
        s.lastKey = key
      }
    } catch {}
  }, 6 * 60 * 60 * 1000)
  filmTimer.unref?.()
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'film': 'filminfo', 'flm': 'filmnotify', 'lrk': 'lirikspotify', 'lrkv': 'lirikv2', 'mov': 'movienotif', 'movi': 'movienotify', 'nmv2': 'animev2', 'nyt': 'oneytmusic', 'one': 'oneplay', 'oney': 'oneyoutube', 'plys': 'playspotify', 'plyv': 'playvideo', 'sv2': 'spotifyv2' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (sock) lastSock = sock
  try {
    if (['lirik2', 'lirikspotify', 'lirikv2'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}lirik2 Rick Astley - Never Gonna Give You Up`)
      return m.reply(await lyricsText(text))
    }
    if (command === 'playspotify') return playSpotifyText(m, sock, text)
    if (command === 'spotifyv2') return m.reply(await spotifyV2Text(text))
    if (command === 'playvideo') return playVideoText(m, sock, text)
    if (command === 'oneplay') return onePlayText(m, sock, text)
    if (['oneyoutube', 'oneyts', 'oneytmusic'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}oneyts never gonna give you up`)
      const q = command === 'oneytmusic' ? text + ' music' : text
      const list = await ytSearchText(q)
      return m.reply(`▶️ *YouTube: ${text}*\n\n${list}`)
    }
    if (command === 'ytv2') {
      if (!text) return m.reply(`Contoh: ${p}ytv2 tutorial masak`)
      const list = await ytSearchText(text)
      return m.reply(`▶️ *YouTube: ${text}*\n\n${list}`)
    }
    if (command === 'rawg') return m.reply(await rawgText(text))
    if (command === 'kitsu') return m.reply(await kitsuText(text))
    if (command === 'animev2') return m.reply(await animeV2Text(text))
    if (command === 'cecan') return cecanText(m, sock)
    if (command === 'filminfo') return m.reply(await filmInfoText(text))
    if (['filmnotify', 'movienotif', 'movienotify'].includes(command)) {
      const arg = text.toLowerCase()
      if (arg === 'off' || arg === 'stop') {
        for (let i = filmSubs.length - 1; i >= 0; i--) if (filmSubs[i].chat === m.chat) filmSubs.splice(i, 1)
        return m.reply('Notifikasi film dimatikan untuk chat ini.')
      }
      if (arg === 'list') return m.reply(filmSubs.some((s) => s.chat === m.chat) ? 'Notifikasi film AKTIF di chat ini.' : 'Notifikasi film tidak aktif di chat ini.')
      if (!filmSubs.find((s) => s.chat === m.chat)) {
        const movies = await topMovies()
        filmSubs.push({ chat: m.chat, lastKey: movies.slice(0, 3).map((x) => x.title).join('|') })
      }
      startFilmTimer()
      const movies = await topMovies()
      return m.reply(`🎬 Notifikasi film aktif (cek tiap 6 jam; hilang bila bot restart).\n\n*Film populer saat ini:*\n${movies.slice(0, 5).map((x, i) => `${i + 1}. ${x.title}`).join('\n')}\n\nMatikan: ${p}movienotify off`)
    }
    return m.reply(`Contoh: ${p}lirik2 <artis - judul> | ${p}playspotify <judul> | ${p}kitsu <anime> | ${p}filminfo <film>`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['lirik2 <artis - judul>', 'playspotify <judul>', 'playvideo <url/judul>', 'rawg <game>', 'spotifyv2 <url>', 'ytv2 <query>', 'kitsu <anime>', 'animev2 <anime>', 'cecan', 'filminfo <film>', 'movienotify [on|off]']
handler.tags = ['search']

module.exports = handler