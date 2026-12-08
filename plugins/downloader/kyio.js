// Migrated from plugins-foreign/rara-rewrite/rara-dl-kyio.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-kyio.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-kyio.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/kyiodl.js): 50 command .kyio* memanggil
// satu agregator publik https://api.kyio.web.id (free tier tanpa key) — tiap
// command = satu endpoint GET dengan param url (link) atau q (kata kunci).
// Implementasi ini ditulis dari nol: tabel endpoint + resolver berlapis.
// TEMUAN SMOKE 2026-11-29 (penting): link unduhan langsung dari Kyio untuk
// audio adalah halaman converter (cnvmp3.com — HTML, bukan MP3), dan endpoint
// TikTok Kyio hanya mengembalikan echo URL sumber. Karena itu media TIDAK
// diambil mentah dari Kyio: URL hasil Kyio divalidasi (tolak text/html),
// dan untuk YouTube dipakai jalur IkyyXD all-in-one via videoId dari Kyio.
// Untuk TikTok dipakai rantai IkyyXD → TikWM → MusicalDown.
const axios = require('axios')
const cheerio = require('cheerio')

const BASE = 'https://api.kyio.web.id'
const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const TIKWM = 'https://www.tikwm.com/api/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const UA_MOBILE = 'Mozilla/5.0 (Linux; Android 15; SM-F958 Build/AP3A.240905.015) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.6723.86 Mobile Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024
const PAGE_HOSTS = /(?:tiktok\.com|youtu\.?be|youtube\.com|instagram\.com|open\.spotify\.com|facebook\.com|fb\.watch|twitter\.com|x\.com|soundcloud\.com|threads\.net|pinterest\.)/i

// cmd -> endpoint kyio, param, jenis hasil yang diharapkan
const TABLE = [
  ['kyioaio', '/api/v2/downloader/aio', 'url', 'video'],
  ['kyioaio2', '/api/v2/downloader/aio-v2', 'url', 'video'],
  ['kyioaio3', '/api/v2/downloader/aio-v3', 'url', 'video'],
  ['kyioaiodl', '/api/v2/aiodl', 'url', 'video'],
  ['kyioapplemusic', '/api/v2/downloader/apple-music', 'url', 'audio'],
  ['kyioapplemusic2', '/api/v2/downloader/apple-music-v2', 'url', 'audio'],
  ['kyiocapcut', '/api/v2/dl/capcut', 'url', 'video'],
  ['kyiocapcut2', '/api/v2/dl/capcut-v2', 'url', 'video'],
  ['kyiodl', '/api/v2/downloader/aio', 'url', 'video'],
  ['kyiofbdl', '/api/v2/downloader/fb', 'url', 'video'],
  ['kyiofbdl2', '/api/v2/downloader/fb-v2', 'url', 'video'],
  ['kyiofbdl3', '/api/v2/downloader/fb-v3', 'url', 'video'],
  ['kyiofbdl4', '/api/v2/downloader/fb-v4', 'url', 'video'],
  ['kyiogdrive', '/api/v2/gdrive', 'url', 'file'],
  ['kyioigdl', '/api/v2/ig', 'url', 'video'],
  ['kyioigdl2', '/api/v2/ig-v2', 'url', 'video'],
  ['kyioigdl3', '/api/v2/downloader/ig-v3', 'url', 'video'],
  ['kyiomediafire', '/api/v2/mediafire', 'url', 'file'],
  ['kyiopinterest', '/api/v2/pinterest', 'url', 'image'],
  ['kyiosavefrom', '/api/v2/downloader/savefrom', 'url', 'video'],
  ['kyiosoundcloud', '/api/v2/downloader/soundcloud', 'url', 'audio'],
  ['kyiosoundcloudplay', '/api/v2/downloader/soundcloud-play', 'q', 'audio'],
  ['kyiospotifydl', '/api/v2/downloader/spotify', 'url', 'audio'],
  ['kyiospotifyplay', '/api/v2/dl/spotify-play', 'q', 'audio'],
  ['kyiospotifyplaylist', '/api/v2/downloader/spotify-playlist', 'url', 'audio'],
  ['kyiospotifysc', '/api/v2/dl/spotify-sc', 'q', 'audio'],
  ['kyiotelesticker', '/api/v2/downloader/tele-sticker', 'url', 'image'],
  ['kyioterabox', '/api/v2/terabox', 'url', 'video'],
  ['kyiothreads', '/api/v2/downloader/threads', 'url', 'video'],
  ['kyiotiktok', '/api/v2/tiktok', 'url', 'video'],
  ['kyiotiktokdl2', '/api/v2/tiktok-v2', 'url', 'video'],
  ['kyiotiktokdl3', '/api/v2/tiktok-v3', 'url', 'video'],
  ['kyiotiktokdl4', '/api/v2/tiktok-v4', 'url', 'video'],
  ['kyiotiktokdl5', '/api/v2/tiktok-v5', 'url', 'video'],
  ['kyiotiktokdl6', '/api/v2/tiktok-v6', 'url', 'video'],
  ['kyiotwdl', '/api/v2/twitter', 'url', 'video'],
  ['kyiotwdl2', '/api/v2/twitter-v2', 'url', 'video'],
  ['kyioy2meta', '/api/v2/downloader/y2meta', 'url', 'video'],
  ['kyioytaudio', '/api/v2/yt-audio', 'url', 'audio'],
  ['kyioytconvert', '/api/v2/downloader/ytconvert', 'url', 'video'],
  ['kyioytdl', '/api/v2/ytdl', 'url', 'video'],
  ['kyioytdl2', '/api/v2/ytdl-v2', 'url', 'video'],
  ['kyioytdl3', '/api/v2/ytdl-v3', 'url', 'video'],
  ['kyioytdl4', '/api/v2/ytdl-v4', 'url', 'video'],
  ['kyioytdl6', '/api/v2/downloader/ytdl-v6', 'url', 'video'],
  ['kyioytfast', '/api/v2/downloader/yt-fast', 'url', 'video'],
  ['kyioytmp3', '/api/v2/dl/yt-mp3', 'url', 'audio'],
  ['kyioytplay', '/api/v2/dl/yt-play', 'q', 'audio'],
  ['kyioytplay2', '/api/v2/downloader/yt-play-v2', 'q', 'audio'],
  ['kyioytvideo', '/api/v2/yt-video', 'url', 'video']
]
const ROWS = Object.fromEntries(TABLE.map(([cmd, path, param, kind]) => [cmd, { path, param, kind }]))
const COMMANDS = TABLE.map(([cmd]) => cmd)

const config = {
  name: 'kyiodl',
  alias: [...COMMANDS.filter((c) => c !== 'kyiodl'), 'kio', 'ky2', 'ky3', 'kydl', 'kypp', 'kc2', 'kycp', 'kt2', 'kyfb', 'kl2', 'kl3', 'kl4', 'kygd', 'kdl', 'kyi2', 'kyi3', 'kymd', 'kypn', 'kysv', 'kysn', 'kyy', 'kysp', 'kay', 'kst', 'ksc', 'kytl', 'kyx', 'kyth', 'kytk', 'kyi4', 'kl5', 'ky6', 'kyil', 'kyy2', 'kyyt', 'krt', 'kl6', 'kyit', 'kp3', 'kyiy', 'keo'],
  category: 'download',
  description: 'Downloader Kyio API — 50 command (YouTube, TikTok, IG, FB, Spotify, dll)',
  usage: '.kyiotiktok <link TikTok> | .kyioytplay <judul lagu> | .kyioaio <link>'
}

const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 500)

function assertMedia(buf, type) {
  const t = String(type || '').toLowerCase()
  const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
  if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
    throw new Error('server mengembalikan halaman web, bukan media')
  }
}

async function fetchBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES,
    maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true
  })
  if (res.status >= 400) throw new Error(`unduh media HTTP ${res.status}`)
  const buf = Buffer.from(res.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  assertMedia(buf, res.headers?.['content-type'])
  return { buf, type: String(res.headers?.['content-type'] || '') }
}

// cari string URL unduhan di dalam objek hasil apa pun bentuknya
function findMediaUrls(obj, depth = 0, out = []) {
  if (!obj || depth > 4) return out
  if (typeof obj === 'string') {
    if (isUrl(obj) && !PAGE_HOSTS.test(obj)) out.push(obj)
    return out
  }
  if (Array.isArray(obj)) { for (const v of obj) findMediaUrls(v, depth + 1, out); return out }
  if (typeof obj === 'object') {
    for (const k of ['download_url', 'downloadUrl', 'audio', 'video', 'url', 'link', 'download', 'stream_url', 'file']) {
      if (typeof obj[k] === 'string' && isUrl(obj[k])) out.push(obj[k])
    }
    // cover/thumbnail sengaja tidak dikumpulkan — bukan media unduhan
    for (const [k, v] of Object.entries(obj)) {
      if (['cover', 'thumbnail', 'thumb', 'artwork', 'image', 'poster'].includes(k)) continue
      findMediaUrls(v, depth + 1, out)
    }
  }
  return out
}

function pickText(r) {
  const lines = []
  if (r?.title) lines.push(`🎬 ${String(r.title).slice(0, 80)}`)
  if (r?.artist) lines.push(`🎤 ${String(r.artist).slice(0, 80)}`)
  if (r?.author) lines.push(`👤 ${String(r.author).slice(0, 80)}`)
  if (r?.duration) lines.push(`⏱️ ${r.duration}`)
  return lines.join('\n')
}

// IkyyXD all-in-one: resolver media generik tanpa key (LIVE, teruji untuk YouTube)
async function ikyyAio(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  return { title: r.title || 'Media', author: r.author || '', duration: r.duration || 0, medias: r.medias }
}

async function tikwmDl(url) {
  const res = await axios.get(TIKWM, { params: { url }, timeout: 90000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const d = res.data?.data
  if (!d || !d.play) return null
  return { title: d.title || 'TikTok', author: d.author?.nickname || '', video: d.play, music: d.music || '', images: Array.isArray(d.images) ? d.images : [] }
}

async function musicalDownDl(url) {
  const home = await axios.get('https://musicaldown.com/en', { timeout: 30000, headers: { 'user-agent': UA_MOBILE }, validateStatus: () => true })
  if (typeof home.data !== 'string') return null
  const $ = cheerio.load(home.data)
  const payload = {}
  $('#submit-form input').each((_, el) => { const n = $(el).attr('name'); if (n) payload[n] = $(el).attr('value') || '' })
  const urlField = Object.keys(payload).find((k) => !payload[k])
  if (!urlField) return null
  payload[urlField] = url
  const cookies = (home.headers?.['set-cookie'] || []).map((c) => String(c).split(';')[0]).join('; ')
  const res = await axios.post('https://musicaldown.com/download', new URLSearchParams(payload).toString(), {
    timeout: 60000,
    headers: { 'user-agent': UA_MOBILE, 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', cookie: cookies, origin: 'https://musicaldown.com', referer: 'https://musicaldown.com/' },
    validateStatus: () => true
  })
  if (typeof res.data !== 'string') return null
  const $$ = cheerio.load(res.data)
  const links = []
  $$('a.download').each((_, el) => { const href = $$(el).attr('href'); if (href) links.push(href) })
  if (!links.length) return null
  return { title: $$('.video-desc').text().trim() || 'TikTok', author: $$('.video-author b').text().trim(), video: links[0], music: '', images: [] }
}

async function sendBuffer(sock, m, { buf, type }, filename, caption) {
  const t = (type || '').toLowerCase()
  if (/audio|mp3|mpeg|ogg|opus|wav|m4a/.test(t) || /\.mp3$/i.test(filename)) {
    await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', fileName: filename }, { quoted: m })
  } else if (/image|jpeg|png|webp|gif/.test(t) || /\.(jpe?g|png|webp|gif)$/i.test(filename)) {
    await sock.sendMessage(m.chat, { image: buf, caption: caption || undefined }, { quoted: m })
  } else if (/pdf|zip|octet-stream/.test(t) || /\.(pdf|zip|apk|docx?)$/i.test(filename)) {
    await sock.sendMessage(m.chat, { document: buf, fileName: filename, mimetype: type.split(';')[0] || 'application/octet-stream', caption: caption || undefined }, { quoted: m })
  } else {
    await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: caption || undefined }, { quoted: m })
  }
}

// kirim satu media dari daftar kandidat URL (coba satu-satu sampai berhasil)
// — kandidat disaring per jenis: URL gambar (cover/thumbnail) tidak boleh
// dipakai untuk audio/video, begitu pula sebaliknya.
const IMG_RE = /\.(jpe?g|png|webp|gif)(\?|$)/i
const AUDIO_RE = /\.(mp3|m4a|ogg|opus|wav|flac)(\?|$)/i
async function trySendUrls(sock, m, urls, kind, caption) {
  let list = [...new Set(urls)]
  if (kind === 'audio') list = list.filter((u) => !IMG_RE.test(u.split('?')[0]))
  if (kind === 'video') list = list.filter((u) => !IMG_RE.test(u.split('?')[0]))
  if (kind === 'image') list = list.filter((u) => IMG_RE.test(u.split('?')[0]) || !AUDIO_RE.test(u.split('?')[0]))
  if (!list.length) list = [...new Set(urls)]
  const errs = []
  for (const u of urls) {
    try {
      const got = await fetchBuffer(u)
      const fname = decodeURIComponent(u.split('/').pop().split('?')[0] || 'media').slice(0, 80) || 'media'
      const ext = kind === 'audio' ? 'mp3' : kind === 'image' ? 'jpg' : 'mp4'
      const file = /\.[a-z0-9]{2,5}$/i.test(fname) ? fname : `${fname || 'media'}.${ext}`
      await sendBuffer(sock, m, got, file, caption || undefined)
      if (caption && /audio/.test(got.type)) await m.reply(caption)
      return true
    } catch (e) { errs.push(String(e?.message || e).slice(0, 60)) }
  }
  throw new Error(errs.join(' | ') || 'tidak ada media yang bisa diunduh')
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kay': 'kyiospotifyplay', 'kc2': 'kyioapplemusic2', 'kdl': 'kyioigdl', 'keo': 'kyioytvideo', 'kio': 'kyioaio', 'kl2': 'kyiofbdl2', 'kl3': 'kyiofbdl3', 'kl4': 'kyiofbdl4', 'kl5': 'kyiotiktokdl5', 'kl6': 'kyioytdl6', 'kp3': 'kyioytmp3', 'krt': 'kyioytconvert', 'ksc': 'kyiospotifysc', 'kst': 'kyiospotifyplaylist', 'kt2': 'kyiocapcut2', 'ky2': 'kyioaio2', 'ky3': 'kyioaio3', 'ky6': 'kyiotiktokdl6', 'kycp': 'kyiocapcut', 'kydl': 'kyioaiodl', 'kyfb': 'kyiofbdl', 'kygd': 'kyiogdrive', 'kyi2': 'kyioigdl2', 'kyi3': 'kyioigdl3', 'kyi4': 'kyiotiktokdl4', 'kyil': 'kyiotwdl', 'kyit': 'kyioytfast', 'kyiy': 'kyioytplay', 'kymd': 'kyiomediafire', 'kypn': 'kyiopinterest', 'kypp': 'kyioapplemusic', 'kysn': 'kyiosoundcloud', 'kysp': 'kyiospotifydl', 'kysv': 'kyiosavefrom', 'kyth': 'kyiothreads', 'kytk': 'kyiotiktok', 'kytl': 'kyiotelesticker', 'kyx': 'kyioterabox', 'kyy': 'kyiosoundcloudplay', 'kyy2': 'kyioy2meta', 'kyyt': 'kyioytaudio' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  const row = ROWS[command]
  const arg = clean(ctx.text ?? '')
  const p = ctx.usedPrefix || '.'
  if (!row) return m.reply(`❌ Command tidak dikenal. Contoh: ${p}kyiotiktok <link>`)
  if (!arg) return m.reply(`📥 *Kyio Downloader*\n\nKirim link atau kata kunci.\nContoh: ${p}${command} ${row.param === 'q' ? '<judul lagu>' : '<link>'}`)
  try {
    // ── TikTok: rantai khusus (endpoint Kyio hanya echo URL sumber) ──
    if (/tiktok\.com/i.test(arg)) {
      const chain = [async () => ikyyAio(arg), tikwmDl, musicalDownDl]
      // ikyyDl mengembalikan bentuk berbeda (medias) → normalisasi
      const norm = async (fn) => {
        const d = await fn()
        if (!d) return null
        if (d.medias) {
          const v = d.medias.find((x) => x.type === 'video') || d.medias[0]
          return { title: d.title, author: d.author, video: v.url, music: '', images: [] }
        }
        return d
      }
      for (const fn of chain) {
        try {
          const d = await norm(fn)
          if (d?.video) { await trySendUrls(sock, m, [d.video], 'video', pickText(d) || undefined); return }
        } catch {}
      }
      return m.reply('❌ TikTok gagal — semua resolver TikTok sedang tidak bisa mengambil video ini (dicek 2026-11-29). Coba lagi nanti.')
    }
    // ── panggil endpoint Kyio untuk metadata ──
    const res = await axios.get(`${BASE}${row.path}`, {
      params: { [row.param]: arg }, timeout: 60000,
      headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    const body = res.data || {}
    const result = body.result ?? body.data ?? body
    if (body.status === false || result?.status === false || result?.error) {
      throw new Error(String(result?.message || result?.error?.message || body.message || 'API menolak permintaan'))
    }
    const caption = pickText(result && typeof result === 'object' ? result : null)
    // ── YouTube: pakai videoId Kyio → IkyyXD (media asli terverifikasi) ──
    // Bila endpoint q (mis. spotify-play) tidak memberi videoId, cari dulu
    // video YouTube lagu itu via yt-play (judul + artis) lalu ambil videoId-nya.
    let videoId = result?.videoId || (isUrl(arg) ? (arg.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/)?.[1] || null) : null)
    if (!videoId && row.param === 'q' && result?.title) {
      try {
        const yt = await axios.get(`${BASE}/api/v2/dl/yt-play`, {
          params: { q: `${result.title} ${result.artist || ''}`.trim() }, timeout: 60000,
          headers: { 'User-Agent': UA }, validateStatus: () => true
        })
        videoId = yt.data?.result?.videoId || null
      } catch {}
    }
    if (videoId) {
      const via = await ikyyAio(`https://www.youtube.com/watch?v=${videoId}`)
      if (via) {
        const wantAudio = row.kind === 'audio'
        const media = wantAudio
          ? (via.medias.find((x) => x.type === 'audio') || via.medias.find((x) => /140|mp3|audio/i.test(String(x.quality || x.url || ''))) || null)
          : (via.medias.find((x) => x.type === 'video') || via.medias[0])
        if (media) { await trySendUrls(sock, m, [media.url], wantAudio ? 'audio' : 'video', caption || `🎬 ${via.title}`); return }
      }
    }
    // ── URL generik: IkyyXD dulu ──
    if (row.param === 'url' && isUrl(arg)) {
      const via = await ikyyAio(arg)
      if (via) {
        const wantAudio = row.kind === 'audio'
        const media = wantAudio
          ? (via.medias.find((x) => x.type === 'audio') || null)
          : (via.medias.find((x) => x.type === 'video') || via.medias.find((x) => x.type === 'image') || via.medias[0])
        if (media) { await trySendUrls(sock, m, [media.url], row.kind, caption || `🎬 ${via.title}`); return }
      }
    }
    // ── terakhir: URL media langsung dari Kyio (divalidasi, tolak HTML) ──
    const urls = findMediaUrls(result)
    if (!urls.length) throw new Error('API tidak mengembalikan link media')
    await trySendUrls(sock, m, urls, row.kind, caption)
  } catch (e) {
    await m.reply(`❌ Kyio gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...COMMANDS, "kay", "kc2", "kdl", "keo", "kio", "kl2", "kl3", "kl4", "kl5", "kl6", "kp3", "krt", "ksc", "kst", "kt2", "ky2", "ky3", "ky6", "kycp", "kydl", "kyfb", "kygd", "kyi2", "kyi3", "kyi4", "kyil", "kyit", "kyiy", "kymd", "kypn", "kypp", "kysn", "kysp", "kysv", "kyth", "kytk", "kytl", "kyx", "kyy", "kyy2", "kyyt"]
handler.help = ['kyiotiktok <link>', 'kyioytplay <judul>', 'kyioaio <link>']
handler.tags = ['downloader']

module.exports = handler