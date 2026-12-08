// Migrated from plugins-foreign/rara-rewrite/rara-dl-mori.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-mori.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-mori.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/morialldownloader.js): .morialldl/
// .morialldownloader/.moridl — universal downloader multi-platform (17
// platform: TikTok, IG, YouTube, FB, X, Spotify, SoundCloud, Pinterest,
// Douyin, RedNote, Pixiv, Bandcamp, dll), batch maks 5 link, subcommand
// platforms/engines, format terbaik otomatis.
// CAKUPAN DIPANGKAS (dicatat di laporan pilot): referensi memakai ~15 scraper
// internal Rara (mori-bridge, omnify, valore, dsb) — sebagian host-nya mati
// (valore 502, omnify 402). Rewrite ini memakai 2 mesin publik tanpa key yang
// LIVE dari VPS: IkyyXD all-in-one + Kyio AIO + TikWM (khusus TikTok).
// Platform yang tetap didukung: semua URL yang bisa di-resolve IkyyXD/Kyio
// (TikTok, YouTube, IG, FB, X, Spotify, SoundCloud, Pinterest, CapCut,
// Threads, Terabox, MediaFire, GDrive, Douyin, SnackVideo, Likee, Reddit,
// Bilibili, Vimeo). Pixiv/Bandcamp/RedNote (scraper khusus Rara) tidak
// dibawa — bila link-nya gagal resolve, bot menjawab jelas.
const axios = require('axios')

const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const KYIO_AIO = 'https://api.kyio.web.id/api/v2/downloader/aio'
const TIKWM = 'https://www.tikwm.com/api/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'morialldownloader',
  alias: ['morialldl', 'moridl', 'mor', 'mori'],
  category: 'download',
  description: 'Universal downloader multi-platform + batch (maks 5 link)',
  usage: '.morialldl <link> [link2 ...] | .morialldl platforms'
}

const PLATFORMS = [
  ['YouTube', /(?:youtube\.com|youtu\.be)/], ['TikTok', /tiktok\.com/],
  ['Instagram', /instagram\.com|instagr\.am/], ['Facebook', /facebook\.com|fb\.watch/],
  ['X / Twitter', /twitter\.com|x\.com/], ['Spotify', /spotify\.com/],
  ['SoundCloud', /soundcloud\.com/], ['Pinterest', /pinterest\./],
  ['CapCut', /capcut\.com/], ['Threads', /threads\.net/],
  ['TeraBox', /terabox\.com/], ['MediaFire', /mediafire\.com/],
  ['Google Drive', /drive\.google\.com/], ['Douyin', /douyin\.com/],
  ['SnackVideo', /snackvideo\.com/], ['Likee', /likee\./],
  ['Reddit', /reddit\.com/], ['Bilibili', /bilibili\.com|b23\.tv/],
  ['Vimeo', /vimeo\.com/], ['Dailymotion', /dailymotion\.com/]
]

function detectPlatform(url) {
  const hit = PLATFORMS.find(([, re]) => re.test(url))
  return hit ? hit[0] : 'Lainnya'
}

async function ikyyAio(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  return { title: r.title || 'Media', author: r.author || '', duration: r.duration || 0, medias: r.medias, engine: 'IkyyXD' }
}

async function kyioAio(url) {
  const res = await axios.get(KYIO_AIO, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r) return null
  const urls = []
  const walk = (o, d = 0) => {
    if (!o || d > 4) return
    if (typeof o === 'string' && /^https?:\/\//.test(o) && !/tiktok\.com|youtube\.com\/watch|instagram\.com|open\.spotify\.com/.test(o)) urls.push(o)
    else if (Array.isArray(o)) o.forEach((v) => walk(v, d + 1))
    else if (typeof o === 'object') Object.values(o).forEach((v) => walk(v, d + 1))
  }
  walk(r)
  if (!urls.length) return null
  return { title: r.title || 'Media', author: r.author || r.artist || '', duration: r.duration || 0, medias: [{ url: urls[0], type: 'video' }], engine: 'Kyio' }
}

async function tikwmDl(url) {
  const res = await axios.get(TIKWM, { params: { url }, timeout: 90000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const d = res.data?.data
  if (!d || !d.play) return null
  const medias = [{ url: d.play, type: 'video', quality: 'no_watermark' }]
  if (d.music) medias.push({ url: d.music, type: 'audio' })
  return { title: d.title || 'TikTok', author: d.author?.nickname || '', duration: d.duration || 0, medias, engine: 'TikWM' }
}

async function resolveUrl(url) {
  let r = await ikyyAio(url)
  if (r) return r
  if (/tiktok\.com/i.test(url)) { r = await tikwmDl(url); if (r) return r }
  return kyioAio(url)
}

async function sendBest(sock, m, data) {
  // coba tiap kandidat media sampai satu berhasil diunduh
  const errs = []
  for (const media of data.medias) {
    try {
      const got = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (got.status >= 400) throw new Error(`unduh media HTTP ${got.status}`)
      const buf = Buffer.from(got.data || [])
      if (buf.length < 500) throw new Error('file media kosong/tidak valid')
      const t = String(got.headers?.['content-type'] || '').toLowerCase()
      const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
      if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
        throw new Error('server mengembalikan halaman web, bukan media')
      }
      const cap = `🎬 ${String(data.title || 'Media').slice(0, 80)}${data.author ? `\n👤 ${data.author}` : ''}\n📥 via ${data.engine || 'MoriDL'}`
      if (media.type === 'audio' || /audio/.test(t)) {
        await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: m })
        await m.reply(cap)
      } else if (media.type === 'image' || /image/.test(t)) {
        await sock.sendMessage(m.chat, { image: buf, caption: cap }, { quoted: m })
      } else {
        await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
      }
      return
    } catch (e) { errs.push(String(e?.message || e).slice(0, 60)) }
  }
  throw new Error(errs.join(' | ') || 'tidak ada media yang bisa diunduh')
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const args = String(ctx.text ?? '').trim().split(/\s+/).filter(Boolean)
  const p = ctx.usedPrefix || '.'
  const first = (args[0] || '').toLowerCase()
  if (!args.length) {
    return m.reply(`📥 *Mori All Downloader*\n\nContoh: ${p}morialldl <link>\n${p}morialldl <link1> <link2> (batch maks 5)\n${p}morialldl platforms — daftar platform`)
  }
  if (first === 'platforms' || first === 'engines' || first === 'list') {
    return m.reply(`📥 *Platform MoriDL:*\n\n${PLATFORMS.map(([n]) => `• ${n}`).join('\n')}\n\nMesin: IkyyXD → TikWM (TikTok) → Kyio AIO`)
  }
  const urls = args.filter((a) => /^https?:\/\//i.test(a)).slice(0, 5)
  if (!urls.length) return m.reply('❌ Kirim link lengkap diawali http:// atau https://')
  let ok = 0
  const errors = []
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i]
    const label = urls.length > 1 ? `[${i + 1}/${urls.length}] ` : ''
    try {
      const data = await resolveUrl(url)
      if (!data) throw new Error(`platform ${detectPlatform(url)} tidak bisa di-resolve`)
      await sendBest(sock, m, data)
      ok++
    } catch (e) {
      errors.push(`${label}${String(e?.message || e).slice(0, 100)}`)
    }
  }
  if (urls.length > 1) await m.reply(`📥 MoriDL: berhasil ${ok}/${urls.length}.${errors.length ? `\n\nGagal:\n${errors.join('\n')}` : ''}`)
  else if (!ok) await m.reply(`❌ MoriDL gagal: ${errors[0] || 'link tidak bisa diproses'}`)
}

handler.command = ['morialldl', 'morialldownloader', 'moridl', 'mor', 'mori']
handler.help = ['morialldl <link>', 'morialldl platforms']
handler.tags = ['downloader']

module.exports = handler