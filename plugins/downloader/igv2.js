// Migrated from plugins-foreign/rara-rewrite/rara-dl-igv2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-igv2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-igv2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/igv2.js): .igv2 <link Instagram> —
// unduh semua media (video/gambar) dari reel/post. Referensi memakai scraper
// FastDL (butuh signature + CORS proxy) lalu IkyyXD. Rewrite memakai IkyyXD
// all-in-one (GET api.ikyyxd.my.id/download/all-in-one?url=, tanpa key,
// LIVE dari VPS) — mengirim semua media yang ditemukan (maks 5).
const axios = require('axios')

const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'igv2',
  alias: [],
  category: 'download',
  description: 'Download semua media Instagram dari link reel/post',
  usage: '.igv2 <link Instagram>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`📸 *IG v2*\n\nContoh: ${p}igv2 <link reel/post Instagram>`)
  if (!/^https?:\/\/\S+$/i.test(arg) || !/instagram\.com|instagr\.am/i.test(arg)) {
    return m.reply('❌ Kirim link Instagram yang valid (reel/post).')
  }
  try {
    const res = await axios.get(IKYY, { params: { url: arg }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const r = res.data?.result
    if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) {
      throw new Error('media Instagram tidak ditemukan (link mungkin privat/dihapus)')
    }
    const cap = `📸 ${String(r.title || 'Instagram').slice(0, 80)}${r.author ? `\n👤 ${r.author}` : ''}`
    for (const media of r.medias.slice(0, 5)) {
      const got = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (got.status >= 400) continue
      const buf = Buffer.from(got.data || [])
      if (buf.length < 500) continue
      const t = String(got.headers?.['content-type'] || '').toLowerCase()
      if (media.type === 'image' || /image/.test(t)) {
        await sock.sendMessage(m.chat, { image: buf, caption: cap }, { quoted: m })
      } else if (media.type === 'audio' || /audio/.test(t)) {
        await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: m })
      } else {
        await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
      }
    }
  } catch (e) {
    await m.reply(`❌ IG v2 gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['igv2']
handler.help = ['igv2 <link>']
handler.tags = ['downloader']

module.exports = handler