// Migrated from plugins-foreign/rara-rewrite/rara-dl-lahelu.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-lahelu.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-lahelu.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/laheludl.js): .laheludl/.lhdl <link
// Lahelu> — unduh media dari post Lahelu. Referensi memakai IkyyXD endpoint
// /download/lahelu dengan param `link` (dicek LIVE: endpoint aktif, menjawab
// "link diperlukan" bila param salah — pemakaian param link dikonfirmasi).
// Rewrite memakai endpoint itu + IkyyXD all-in-one sebagai fallback.
const axios = require('axios')

const IKYY_LAHELU = 'https://api.ikyyxd.my.id/download/lahelu'
const IKYY_AIO = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'laheludl',
  alias: ['lhdl', 'lah'],
  category: 'download',
  description: 'Download media Lahelu dari link post',
  usage: '.laheludl <link Lahelu>'
}

function mediasOf(r) {
  if (!r) return []
  if (Array.isArray(r.medias) && r.medias.length) return r.medias
  const out = []
  const walk = (o, d = 0) => {
    if (!o || d > 4) return
    if (typeof o === 'string' && /^https?:\/\//.test(o) && /\.(mp4|jpe?g|png|webp|mp3)(\?|$)/i.test(o)) out.push({ url: o, type: /\.mp3/i.test(o) ? 'audio' : /\.(jpe?g|png|webp)/i.test(o) ? 'image' : 'video' })
    else if (Array.isArray(o)) o.forEach((v) => walk(v, d + 1))
    else if (typeof o === 'object') Object.values(o).forEach((v) => walk(v, d + 1))
  }
  walk(r)
  return out
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`📥 *Lahelu DL*\n\nContoh: ${p}laheludl <link Lahelu>`)
  if (!/^https?:\/\/\S+$/i.test(arg) || !/lahelu\.com/i.test(arg)) return m.reply('❌ Kirim link Lahelu yang valid.')
  try {
    let data = null
    const res = await axios.get(IKYY_LAHELU, { params: { link: arg }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const r = res.data?.result
    if (res.data?.status && r && !r.error) {
      const medias = mediasOf(r)
      if (medias.length) data = { title: r.title || 'Lahelu', author: r.author || '', medias }
    }
    if (!data) {
      const aio = await axios.get(IKYY_AIO, { params: { url: arg }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const r2 = aio.data?.result
      if (aio.data?.status && r2 && !r2.error && Array.isArray(r2.medias) && r2.medias.length) {
        data = { title: r2.title || 'Lahelu', author: r2.author || '', medias: r2.medias }
      }
    }
    if (!data) throw new Error('media Lahelu tidak ditemukan')
    const cap = `📥 ${String(data.title).slice(0, 80)}${data.author ? `\n👤 ${data.author}` : ''}\n📥 via Lahelu DL`
    for (const media of data.medias.slice(0, 5)) {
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
    await m.reply(`❌ Lahelu gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['laheludl', 'lhdl', 'lah']
handler.help = ['laheludl <link>']
handler.tags = ['downloader']

module.exports = handler