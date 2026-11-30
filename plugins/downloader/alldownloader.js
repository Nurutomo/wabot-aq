// Migrated from plugins-foreign/rara-rewrite/rara-dl-alldownloader.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-alldownloader.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-alldownloader.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/alldownloader.js): .alldl2/
// .alldownloader — universal downloader, 1 link, tampilkan daftar format
// lalu unduh pilihan. Referensi memakai Omnify AIO (dicek LIVE: 402/502 —
// host tidak lagi melayani) + rantai fallback internal.
// Rewrite memakai mesin publik tanpa key yang LIVE dari VPS: IkyyXD all-in-one
// (primair) + Kyio AIO (fallback). Daftar format disederhanakan: bot memilih
// format terbaik (video dulu, lalu audio, lalu gambar) dan mengirimnya.
const axios = require('axios')

const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const KYIO_AIO = 'https://api.kyio.web.id/api/v2/downloader/aio'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'alldownloader',
  alias: ['alldl2', 'lldw'],
  category: 'download',
  description: 'Universal downloader semua platform — 1 link, format terbaik otomatis',
  usage: '.alldownloader <link>'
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
  const found = []
  const walk = (o, d = 0) => {
    if (!o || d > 4) return
    if (typeof o === 'string' && /^https?:\/\//.test(o) && !/tiktok\.com|youtube\.com\/watch|instagram\.com|open\.spotify\.com/.test(o)) found.push(o)
    else if (Array.isArray(o)) o.forEach((v) => walk(v, d + 1))
    else if (typeof o === 'object') Object.values(o).forEach((v) => walk(v, d + 1))
  }
  walk(r)
  if (!found.length) return null
  return { title: r.title || 'Media', author: r.author || r.artist || '', duration: r.duration || 0, medias: [{ url: found[0], type: 'video' }], engine: 'Kyio' }
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`📥 *All Downloader*\n\nContoh: ${p}alldownloader <link>\nYouTube, TikTok, IG, FB, X, Spotify, SoundCloud, Pinterest, CapCut, dll.`)
  if (!/^https?:\/\/\S+$/i.test(arg)) return m.reply('❌ Kirim link lengkap diawali http:// atau https://')
  try {
    let data = await ikyyAio(arg)
    if (!data) data = await kyioAio(arg)
    if (!data) throw new Error('link tidak bisa diproses')
    const media = data.medias.find((x) => x.type === 'video') || data.medias.find((x) => x.type === 'audio') || data.medias[0]
    const got = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (got.status >= 400) throw new Error(`unduh media HTTP ${got.status}`)
    const buf = Buffer.from(got.data || [])
    if (buf.length < 500) throw new Error('file media kosong/tidak valid')
    const t = String(got.headers?.['content-type'] || '').toLowerCase()
    const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
    if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
      throw new Error('server mengembalikan halaman web, bukan media')
    }
    const cap = `🎬 ${String(data.title || 'Media').slice(0, 80)}${data.author ? `\n👤 ${data.author}` : ''}\n📥 via ${data.engine}`
    if (media.type === 'audio' || /audio/.test(t)) {
      await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: m })
      await m.reply(cap)
    } else if (media.type === 'image' || /image/.test(t)) {
      await sock.sendMessage(m.chat, { image: buf, caption: cap }, { quoted: m })
    } else {
      await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
    }
  } catch (e) {
    await m.reply(`❌ AllDownloader gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['alldl2', 'alldownloader', 'lldw']
handler.help = ['alldownloader <link>']
handler.tags = ['downloader']

module.exports = handler