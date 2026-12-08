// Migrated from plugins-foreign/rara-rewrite/rara-dl-downloader.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-downloader.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-downloader.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/downloader.js): .dl2/.downloader/.get2 —
// 1 perintah, terima link ATAU kata kunci + format (mp3/mp4/hd/sd/audio/video/
// image): YouTube (cari lalu unduh), SoundCloud, Spotify, MediaFire, atau
// AIO generik. Rewrite memakai mesin publik tanpa key yang LIVE dari VPS:
// IkyyXD all-in-one untuk semua URL + Kyio yt-play untuk pencarian lagu.
// SoundCloud via API resminya butuh client_id (tidak dimiliki) → dilewati
// lewat jalur AIO; bila AIO gagal, bot menjawab jelas, bukan mengarang link.
const axios = require('axios')

const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const KYIO_PLAY = 'https://api.kyio.web.id/api/v2/dl/yt-play'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'downloader',
  alias: ['dl2', 'get2', 'down'],
  category: 'download',
  description: 'Downloader serbaguna — link atau kata kunci + format (mp3/mp4/hd/audio)',
  usage: '.downloader <link/kata kunci> [mp3|mp4|hd|audio|image]'
}

const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')
const clean = (s) => String(s || '').trim()
const FORMAT_WORDS = ['mp3', 'mp4', 'audio', 'video', 'hd', 'sd', '720', '1080', 'image', 'img', 'file', 'all']

async function ikyyAio(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  return { title: r.title || 'Media', author: r.author || '', thumbnail: r.thumbnail || '', duration: r.duration || 0, medias: r.medias }
}

async function kyioPlay(query) {
  const res = await axios.get(KYIO_PLAY, { params: { q: query }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r) return null
  // Kyio hanya dipakai sebagai pencari (videoId/judul). Link audio langsung
  // Kyio adalah halaman converter (HTML), BUKAN mp3 — diverifikasi smoke.
  if (r.videoId) {
    const via = await ikyyAio(`https://www.youtube.com/watch?v=${r.videoId}`)
    if (via) {
      const audio = via.medias.find((x) => x.type === 'audio') || via.medias.find((x) => /140|mp3|audio/i.test(String(x.quality || x.url || '')))
      const video = via.medias.find((x) => x.type === 'video') || null
      const medias = [audio, video].filter(Boolean)
      if (medias.length) return { title: r.title || via.title || query, author: r.artist || via.author || '', duration: r.duration || via.duration || '', medias }
    }
  }
  const url = r?.audio || r?.download_url
  if (!url) return null
  return { title: r.title || query, author: r.artist || '', duration: r.duration || '', medias: [{ url, type: 'audio', quality: 'mp3', untrusted: true }] }
}

function pickMedia(medias, want) {
  const isAudio = (x) => x.type === 'audio' || /\.mp3$/i.test(x.url || '')
  const isImage = (x) => x.type === 'image' || /\.(jpe?g|png|webp)$/i.test((x.url || '').split('?')[0])
  const isVideo = (x) => x.type === 'video' || /\.mp4$/i.test((x.url || '').split('?')[0])
  if (want === 'audio' || want === 'mp3') return medias.find(isAudio) || null
  if (want === 'image' || want === 'img') return medias.find(isImage) || null
  if (want === 'hd' || want === '1080') return medias.find((x) => isVideo(x) && /hd|1080/i.test(String(x.quality || ''))) || medias.find(isVideo) || null
  return medias.find(isVideo) || medias.find(isAudio) || medias.find(isImage) || medias[0]
}

async function sendMedia(sock, m, media, meta) {
  const res = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status >= 400) throw new Error(`unduh media HTTP ${res.status}`)
  const buf = Buffer.from(res.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  const t = String(res.headers?.['content-type'] || '').toLowerCase()
  const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
  if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
    throw new Error('server mengembalikan halaman web, bukan media')
  }
  const cap = [`🎬 ${String(meta.title || 'Media').slice(0, 80)}`, meta.author ? `👤 ${meta.author}` : '', meta.duration ? `⏱️ ${meta.duration}` : ''].filter(Boolean).join('\n')
  const name = (meta.title || 'media').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 50) || 'media'
  if (media.type === 'audio' || /audio|mp3|mpeg/.test(t)) {
    await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', fileName: `${name}.mp3` }, { quoted: m })
    if (cap) await m.reply(cap)
  } else if (media.type === 'image' || /image/.test(t)) {
    await sock.sendMessage(m.chat, { image: buf, caption: cap || undefined }, { quoted: m })
  } else if (/pdf|zip|octet-stream/.test(t)) {
    await sock.sendMessage(m.chat, { document: buf, fileName: `${name}.bin`, mimetype: t.split(';')[0], caption: cap || undefined }, { quoted: m })
  } else {
    await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap || undefined }, { quoted: m })
  }
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const parts = clean(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const p = ctx.usedPrefix || '.'
  if (!parts.length) return m.reply(`📥 *Downloader*\n\nContoh: ${p}downloader <link>\n${p}downloader <judul lagu> mp3\n${p}downloader <link youtube> hd`)
  let want = 'video'
  const last = parts[parts.length - 1].toLowerCase()
  if (parts.length > 1 && FORMAT_WORDS.includes(last)) { want = last; parts.pop() }
  const input = parts.join(' ')
  try {
    let data = null
    if (isUrl(input)) data = await ikyyAio(input)
    else data = await kyioPlay(input)
    if (!data) throw new Error(isUrl(input) ? 'link tidak bisa diproses' : 'lagu tidak ditemukan')
    const media = pickMedia(data.medias, want)
    if (!media) throw new Error(`tidak ada media ${want} untuk input ini`)
    await sendMedia(sock, m, media, data)
  } catch (e) {
    await m.reply(`❌ Downloader gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['dl2', 'downloader', 'get2', 'down']
handler.help = ['downloader <link>', 'downloader <judul> mp3']
handler.tags = ['downloader']

module.exports = handler