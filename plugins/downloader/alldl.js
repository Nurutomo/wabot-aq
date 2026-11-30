// Migrated from plugins-foreign/rara-rewrite/rara-dl-alldl.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-alldl.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-alldl.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/alldl.js): .alldl/.dl/.download + varian
// kualitas (.alldl_hd/.alldl_video/.alldl_audio/.alldl_image) — 1 link apa pun,
// unduh otomatis. Referensi memakai SaveNow (butuh key Rara di apikeys.json,
// TIDAK tersedia di bot — tidak disalin) + rantai fallback. Rewrite ini memakai
// mesin publik tanpa key yang terverifikasi LIVE dari VPS: IkyyXD all-in-one
// (GET api.ikyyxd.my.id/download/all-in-one?url=) + TikWM untuk TikTok.
// IkyyXD all-in-one (tanpa key, LIVE untuk YouTube) + TikWM untuk TikTok.
// CATATAN SMOKE: unduhan TikTok gagal HTTP 400 dari URL tikwm (resolver
// TikTok sedang down dari VPS 2026-11-29); handler mencoba semua kandidat
// URL dan hanya gagal setelah semuanya dicoba.
const axios = require('axios')

const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const TIKWM = 'https://www.tikwm.com/api/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'alldl',
  alias: ['alldl_audio', 'alldl_hd', 'alldl_image', 'alldl_video', 'dl', 'download', 'aa', 'alld', 'lld', 'lldl', 'dow'],
  category: 'download',
  description: 'Universal downloader — 1 link apa pun (TikTok, YouTube, IG, FB, X, dll)',
  usage: '.alldl <link> | .alldl_audio <link> | .alldl_hd <link>'
}

const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')
const clean = (s) => String(s || '').trim()

async function ikyyAio(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  return { title: r.title || 'Media', author: r.author || '', thumbnail: r.thumbnail || '', duration: r.duration || 0, medias: r.medias }
}

async function tikwmDl(url) {
  const res = await axios.get(TIKWM, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const d = res.data?.data
  if (!d) return null
  const medias = []
  if (d.play) medias.push({ url: d.play, type: 'video', quality: 'no_watermark' })
  if (d.wmplay) medias.push({ url: d.wmplay, type: 'video', quality: 'watermark' })
  if (d.music) medias.push({ url: d.music, type: 'audio', quality: 'music' })
  if (Array.isArray(d.images)) d.images.forEach((u) => medias.push({ url: u, type: 'image', quality: 'image' }))
  if (!medias.length) return null
  return { title: d.title || 'TikTok', author: d.author?.nickname || d.author?.unique_id || '', thumbnail: d.cover || '', duration: d.duration || 0, medias }
}

async function fetchBuffer(url) {
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status >= 400) throw new Error(`unduh media HTTP ${res.status}`)
  const buf = Buffer.from(res.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  const t = String(res.headers?.['content-type'] || '').toLowerCase()
  const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
  if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
    throw new Error('server mengembalikan halaman web, bukan media')
  }
  return { buf, type: String(res.headers?.['content-type'] || '') }
}

async function sendMedia(sock, m, medias, meta, want) {
  // coba tiap kandidat media sampai satu berhasil diunduh (URL resolver
  // kadang mengembalikan link mati — mis. tikwm hdplay HTTP 400)
  const ordered = [...medias].sort((a, b) => {
    const score = (x) => (want === 'audio' ? (x.type === 'audio' ? 0 : 1) : want === 'image' ? (x.type === 'image' ? 0 : 1) : (x.type === 'video' ? 0 : 1))
    return score(a) - score(b)
  })
  const errs = []
  for (const media of ordered) {
    try {
      const { buf, type } = await fetchBuffer(media.url)
      const cap = [`🎬 ${String(meta.title || 'Media').slice(0, 80)}`, meta.author ? `👤 ${meta.author}` : '', meta.duration ? `⏱️ ${meta.duration}` : ''].filter(Boolean).join('\n')
      const t = (type || '').toLowerCase()
      const name = (meta.title || 'media').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 50) || 'media'
      if (media.type === 'audio' || /audio|mp3|mpeg/.test(t)) {
        await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', fileName: `${name}.mp3` }, { quoted: m })
        if (cap) await m.reply(cap)
      } else if (media.type === 'image' || /image/.test(t)) {
        await sock.sendMessage(m.chat, { image: buf, caption: cap || undefined }, { quoted: m })
      } else {
        await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap || undefined }, { quoted: m })
      }
      return
    } catch (e) { errs.push(String(e?.message || e).slice(0, 60)) }
  }
  throw new Error(errs.join(' | ') || 'tidak ada media yang bisa diunduh')
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aa': 'alldl_audio', 'alld': 'alldl_hd', 'dow': 'download', 'lld': 'alldl_image', 'lldl': 'alldl_video' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const command = String(ctx.command || m.command || 'alldl').toLowerCase()
  const arg = clean(ctx.text ?? '')
  const p = ctx.usedPrefix || '.'
  const want = command === 'alldl_audio' ? 'audio' : command === 'alldl_image' ? 'image' : command === 'alldl_hd' ? 'hd' : 'video'
  if (!arg) return m.reply(`📥 *All Downloader*\n\nContoh: ${p}alldl <link>\n${p}alldl_audio <link> — audio saja\n${p}alldl_hd <link> — kualitas tertinggi\n${p}alldl_image <link> — gambar saja`)
  if (!isUrl(arg)) return m.reply('❌ Kirim link lengkap diawali http:// atau https://')
  try {
    let data = await ikyyAio(arg)
    if (!data && /tiktok\.com|vt\.tiktok/i.test(arg)) data = await tikwmDl(arg)
    if (!data) throw new Error('link tidak bisa diproses (coba lagi atau pakai .alldl2)')
    if (want !== 'video') {
      const hasWant = data.medias.some((x) => (want === 'audio' ? x.type === 'audio' : want === 'image' ? x.type === 'image' : x.type === 'video'))
      if (!hasWant) throw new Error(`tidak ada media jenis ${want} untuk link ini`)
    }
    await sendMedia(sock, m, data.medias, data, want)
  } catch (e) {
    await m.reply(`❌ AllDL gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['alldl', 'alldl_audio', 'alldl_hd', 'alldl_image', 'alldl_video', 'dl', 'download', 'aa', 'alld', 'dow', 'lld', 'lldl']
handler.help = ['alldl <link>', 'alldl_audio <link>', 'alldl_hd <link>']
handler.tags = ['downloader']

module.exports = handler