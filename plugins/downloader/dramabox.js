// Migrated from plugins-foreign/rara-rewrite/rara-dl-dramabox.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-dramabox.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-dramabox.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/dramaboxdl.js): .dbdl/.dramaboxdl
// <link DramaBox> — unduh episode DramaBox (video). Referensi memakai IkyyXD
// endpoint /download/dramabox (dicek LIVE: endpoint aktif, memvalidasi format
// URL https://www.dramabox.com/in/video/{bookId}_{slug}/{chapterId}_Episode-N).
// Rewrite memakai endpoint itu (tanpa key) + IkyyXD all-in-one sebagai
// fallback, dengan pemetik media generik.
const axios = require('axios')

const IKYY_DRAMA = 'https://api.ikyyxd.my.id/download/dramabox'
const IKYY_AIO = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'dramaboxdl',
  alias: ['dbdl', 'dram'],
  category: 'download',
  description: 'Download episode DramaBox',
  usage: '.dramaboxdl <link episode DramaBox>'
}

function collectMedias(r) {
  if (!r) return []
  if (Array.isArray(r.medias) && r.medias.length) return r.medias
  const out = []
  const walk = (o, d = 0) => {
    if (!o || d > 4) return
    if (typeof o === 'string' && /^https?:\/\//.test(o) && /\.(mp4|m3u8|mp3)(\?|$)/i.test(o)) out.push({ url: o, type: /\.mp3/i.test(o) ? 'audio' : 'video' })
    else if (Array.isArray(o)) o.forEach((v) => walk(v, d + 1))
    else if (typeof o === 'object') Object.values(o).forEach((v) => walk(v, d + 1))
  }
  walk(r)
  return out
}

async function resolve(url) {
  const res = await axios.get(IKYY_DRAMA, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (res.data?.status && r && !r.error) {
    const medias = collectMedias(r)
    if (medias.length) return { title: r.title || 'DramaBox', author: r.author || '', medias }
  }
  const aio = await axios.get(IKYY_AIO, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r2 = aio.data?.result
  if (aio.data?.status && r2 && !r2.error && Array.isArray(r2.medias) && r2.medias.length) {
    return { title: r2.title || 'DramaBox', author: r2.author || '', medias: r2.medias }
  }
  return null
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`🎬 *DramaBox DL*\n\nContoh: ${p}dramaboxdl <link episode DramaBox>`)
  if (!/^https?:\/\/\S+$/i.test(arg) || !/dramabox\.com/i.test(arg)) return m.reply('❌ Kirim link DramaBox yang valid.')
  try {
    const data = await resolve(arg)
    if (!data) throw new Error('episode tidak ditemukan / link tidak valid')
    const media = data.medias.find((x) => x.type === 'video') || data.medias[0]
    const got = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (got.status >= 400) throw new Error(`unduh video HTTP ${got.status}`)
    const buf = Buffer.from(got.data || [])
    if (buf.length < 500) throw new Error('file video kosong/tidak valid')
    const cap = `🎬 ${String(data.title).slice(0, 80)}${data.author ? `\n👤 ${data.author}` : ''}\n📥 via DramaBox DL`
    await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ DramaBox gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['dbdl', 'dramaboxdl', 'dram']
handler.help = ['dramaboxdl <link>']
handler.tags = ['downloader']

module.exports = handler