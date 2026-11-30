// Migrated from plugins-foreign/rara-rewrite/rara-dl-mp4.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-mp4.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-mp4.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/mp4.js): .mp4 <link mp4 langsung> —
// unduh file MP4 dari URL langsung lalu kirim sebagai video + info nama
// file & ukuran. Rewrite memakai axios (arraybuffer, batas 90 MB) dengan
// validasi content-type/ekstensi, tanpa dependensi file lokal/tmp.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'mp4',
  alias: [],
  category: 'download',
  description: 'Download file MP4 dari link langsung',
  usage: '.mp4 <link video .mp4>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const url = String(ctx.text ?? '').trim().split(/\s+/)[0] || ''
  const p = ctx.usedPrefix || '.'
  if (!url) return m.reply(`🎬 *MP4 Downloader*\n\nContoh: ${p}mp4 https://example.com/video.mp4`)
  if (!/^https?:\/\/\S+$/i.test(url)) return m.reply('❌ Kirim link langsung diawali http:// atau https://')
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer', timeout: 120000, maxRedirects: 5,
      maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES,
      headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    if (res.status >= 400) throw new Error(`HTTP ${res.status}`)
    const buf = Buffer.from(res.data || [])
    if (buf.length < 500) throw new Error('file kosong/tidak valid')
    const type = String(res.headers?.['content-type'] || '').toLowerCase()
    if (type && !/video|octet-stream/.test(type) && !/\.mp4$/i.test(url)) {
      throw new Error(`URL ini bukan video (content-type: ${type.split(';')[0]})`)
    }
    const fileName = decodeURIComponent(url.split('/').pop().split('?')[0] || `video_${Date.now()}.mp4`).slice(0, 80)
    const sizeMb = (buf.length / 1024 / 1024).toFixed(2)
    const cap = `🎬 ${fileName}\n📦 ${sizeMb} MB\n📥 Direct MP4`
    await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ MP4 gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['mp4']
handler.help = ['mp4 <link .mp4>']
handler.tags = ['downloader']

module.exports = handler