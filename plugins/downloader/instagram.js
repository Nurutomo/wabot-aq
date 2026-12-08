// Migrated from plugins-foreign/rara-rewrite/rara-dl-instagram.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-instagram.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-instagram.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/instagrammedia.js): .igvideo/.igimage/
// .igaudio — ambil media dari link Instagram (reel/post), kirim per jenis.
// Referensi memakai IkyyXD all-in-one dulu lalu FastDL (butuh signature +
// CORS proxy — tidak bisa direplikasi tanpa key internal). Rewrite memakai
// IkyyXD all-in-one (GET api.ikyyxd.my.id/download/all-in-one?url=, tanpa key,
// LIVE dari VPS) dan memfilter media per jenis.
// CATATAN KONFLIK: .igaudio sudah dipakai plugin richbot igmp3.js → DITRIM,
// tidak dipasang di sini.
const axios = require('axios')

const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'instagrammedia',
  alias: ['igimage', 'igvideo', 'igi', 'igv'],
  category: 'download',
  description: 'Download media Instagram — video atau gambar dari link reel/post',
  usage: '.igvideo <link Instagram> | .igimage <link Instagram>'
}

const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')

async function ikyyAio(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  return { title: r.title || 'Instagram', author: r.author || '', thumbnail: r.thumbnail || '', medias: r.medias }
}

async function sendOne(sock, m, media, meta) {
  const res = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status >= 400) throw new Error(`unduh media HTTP ${res.status}`)
  const buf = Buffer.from(res.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  const t = String(res.headers?.['content-type'] || '').toLowerCase()
  const cap = `📸 ${String(meta.title || 'Instagram').slice(0, 80)}${meta.author ? `\n👤 ${meta.author}` : ''}`
  if (media.type === 'audio' || /audio/.test(t)) {
    await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: m })
  } else if (media.type === 'image' || /image/.test(t)) {
    await sock.sendMessage(m.chat, { image: buf, caption: cap }, { quoted: m })
  } else {
    await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
  }
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'igi': 'igimage', 'igv': 'igvideo' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const command = String(ctx.command || m.command || 'igvideo').toLowerCase()
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`📸 *Instagram Media*\n\nContoh: ${p}igvideo <link reel Instagram>\n${p}igimage <link post Instagram>`)
  if (!isUrl(arg) || !/instagram\.com|instagr\.am/i.test(arg)) return m.reply('❌ Kirim link Instagram yang valid (reel/post).')
  try {
    const data = await ikyyAio(arg)
    if (!data) throw new Error('media Instagram tidak ditemukan (link mungkin privat/dihapus)')
    const want = command === 'igimage' ? 'image' : 'video'
    const isImage = (x) => x.type === 'image' || /\.(jpe?g|png|webp)$/i.test((x.url || '').split('?')[0])
    const isVideo = (x) => x.type === 'video' || /\.mp4$/i.test((x.url || '').split('?')[0])
    const picked = data.medias.filter(want === 'image' ? isImage : isVideo)
    const list = picked.length ? picked : data.medias
    for (const media of list.slice(0, 5)) await sendOne(sock, m, media, data)
    if (!picked.length) await m.reply(`ℹ️ Tidak ada media ${want} — dikirim media yang tersedia (${list.length}).`)
  } catch (e) {
    await m.reply(`❌ Instagram gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['igimage', 'igvideo', 'igi', 'igv']
handler.help = ['igvideo <link>', 'igimage <link>']
handler.tags = ['downloader']

module.exports = handler