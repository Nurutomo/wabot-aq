// Migrated from plugins-foreign/rara-rewrite/rara-dl-spotifyplay.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-spotifyplay.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-spotifyplay.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/spotifyplay2.js): .spotifyplay2/
// .spotplay2 <judul> — cari lagu Spotify lalu kirim MP3 320kbps + info
// judul/artis/album/genre. Referensi memakai api.spotifydown.org (dicek
// LIVE: diblokir anti-bot JS challenge dari VPS) + iTunes untuk genre.
// Rewrite memakai Kyio spotify-play (GET api.kyio.web.id/api/v2/dl/
// spotify-play?q=, tanpa key — dicek LIVE 2026-11-29, mengembalikan
// download_url MP3) + iTunes Search API untuk info album/genre.
const axios = require('axios')

const KYIO_PLAY = 'https://api.kyio.web.id/api/v2/dl/spotify-play'
const KYIO_YTPLAY = 'https://api.kyio.web.id/api/v2/dl/yt-play'
const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const ITUNES = 'https://itunes.apple.com/search'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'spotifyplay2',
  alias: ['spotplay2', 'sp2', 'sptp'],
  category: 'download',
  description: 'Cari & download lagu Spotify (MP3) berdasarkan judul',
  usage: '.spotifyplay2 <judul lagu>'
}

async function itunesInfo(title, artist) {
  try {
    const res = await axios.get(ITUNES, {
      params: { term: `${title} ${artist || ''}`.trim(), limit: 1, media: 'music' },
      timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    return res.data?.results?.[0] || null
  } catch { return null }
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const query = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!query) return m.reply(`🎵 *Spotify Play 2*\n\nContoh: ${p}spotifyplay2 Never Gonna Give You Up`)
  try {
    const res = await axios.get(KYIO_PLAY, { params: { q: query }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const r = res.data?.result
    if (!res.data?.status || !r) throw new Error('lagu tidak ditemukan')
    // Link audio langsung Kyio adalah halaman converter (HTML), bukan MP3 —
    // diverifikasi smoke 2026-11-29. Jalur: cari video YouTube lagu itu via
    // Kyio yt-play (videoId) → ambil audio asli via IkyyXD all-in-one.
    // Fallback terakhir: preview 30 detik iTunes (URL langsung, tanpa unduh).
    let audioUrl = null
    let title = r.title || query
    let artist = r.artist || ''
    let album = r.album || ''
    let duration = r.duration || ''
    try {
      const yt = await axios.get(KYIO_YTPLAY, { params: { q: `${title} ${artist}`.trim() }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const vid = yt.data?.result?.videoId
      if (vid) {
        const via = await axios.get(IKYY, { params: { url: `https://www.youtube.com/watch?v=${vid}` }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
        const rr = via.data?.result
        const medias = rr && !rr.error && Array.isArray(rr.medias) ? rr.medias : []
        audioUrl = (medias.find((x) => x.type === 'audio') || medias.find((x) => /140|mp3|audio/i.test(String(x.quality || x.url || ''))) || {}).url || null
        if (rr?.title) title = rr.title
      }
    } catch {}
    const info = await itunesInfo(title, artist)
    if (audioUrl) {
      const got = await axios.get(audioUrl, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (got.status >= 400) throw new Error(`unduh audio HTTP ${got.status}`)
      const buf = Buffer.from(got.data || [])
      if (buf.length < 1000) throw new Error('file audio kosong/tidak valid')
      const t = String(got.headers?.['content-type'] || '').toLowerCase()
      const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
      if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
        throw new Error('server mengembalikan halaman web, bukan audio')
      }
      const name = String(title).replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 60) || 'lagu'
      await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', fileName: `${name}.mp3` }, { quoted: m })
    } else if (info?.previewUrl) {
      await sock.sendMessage(m.chat, { audio: { url: info.previewUrl }, mimetype: 'audio/mpeg' }, { quoted: m })
    } else {
      throw new Error('audio lagu tidak ditemukan (coba judul lain)')
    }
    const lines = [
      `🎵 ${title}`,
      `🎤 ${artist || info?.artistName || '-'}`,
      `💿 ${album || info?.collectionName || '-'}`,
    ]
    if (info?.primaryGenreName) lines.push(`🎼 Genre: ${info.primaryGenreName}`)
    if (duration) lines.push(`⏱️ ${duration}`)
    lines.push(audioUrl ? '📥 MP3 via Spotify Play 2' : '📥 Preview 30 dtk (iTunes) via Spotify Play 2')
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ Spotify Play gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['spotifyplay2', 'spotplay2', 'sp2', 'sptp']
handler.help = ['spotifyplay2 <judul lagu>']
handler.tags = ['downloader']

module.exports = handler