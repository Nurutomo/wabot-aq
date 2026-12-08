// Migrated from plugins-foreign/rara-rewrite/rara-dl-tiktokv3.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-tiktokv3.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-tiktokv3.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/tiktokv3.js): .tiktokv3/.tt3/.ttdl3 —
// unduh video TikTok (tanpa watermark), kirim caption judul/author/durasi/
// views/likes; bila video berupa slideshow kirim gambar-gambarnya + audio.
// Rantai mesin (ditulis dari nol, tanpa key): IkyyXD all-in-one → TikWM API
// → MusicalDown (form GET /en lalu POST /download) → gagal jelas.
// CATATAN SMOKE 2026-11-29: SEMUA resolver TikTok sedang down dari VPS
// (TikWM "Url parsing is failed", ikyy "No medias found", MusicalDown
// menolak form, yuulabs 404) — pengiriman video TikTok live BELUM terbukti;
// smoke hanya membuktikan jalur error yang jelas + struktur kode.
const axios = require('axios')
const cheerio = require('cheerio')

const TIKWM = 'https://www.tikwm.com/api/'
const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const UA_MOBILE = 'Mozilla/5.0 (Linux; Android 15; SM-F958 Build/AP3A.240905.015) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.6723.86 Mobile Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'tiktokv3',
  alias: ['tt3', 'ttdl3', 'ti3'],
  category: 'download',
  description: 'Download video TikTok tanpa watermark (v3)',
  usage: '.tiktokv3 <link TikTok>'
}

function assertMedia(buf, type) {
  const t = String(type || '').toLowerCase()
  const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
  if (/text\/html/.test(t) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
    throw new Error('server mengembalikan halaman web, bukan media')
  }
}

async function fetchBuffer(url) {
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status >= 400) throw new Error(`unduh media HTTP ${res.status}`)
  const buf = Buffer.from(res.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  assertMedia(buf, res.headers?.['content-type'])
  return buf
}

async function tikwmDl(url) {
  const res = await axios.get(TIKWM, { params: { url }, timeout: 90000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const d = res.data?.data
  if (!d || !d.play) return null
  return {
    title: d.title || '', author: d.author?.nickname || d.author?.unique_id || '',
    username: d.author?.unique_id || '', duration: d.duration || 0,
    views: d.play_count || 0, likes: d.digg_count || 0,
    video: d.play || d.wmplay || '', music: d.music || '',
    images: Array.isArray(d.images) ? d.images : []
  }
}

async function ikyyDl(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  const video = r.medias.find((x) => x.type === 'video') || r.medias[0]
  return { title: r.title || '', author: r.author || '', username: '', duration: r.duration || 0, views: 0, likes: 0, video: video.url, music: (r.medias.find((x) => x.type === 'audio') || {}).url || '', images: [] }
}

async function musicalDownDl(url) {
  const home = await axios.get('https://musicaldown.com/en', { timeout: 30000, headers: { 'user-agent': UA_MOBILE }, validateStatus: () => true })
  if (typeof home.data !== 'string') return null
  const $ = cheerio.load(home.data)
  const payload = {}
  $('#submit-form input').each((_, el) => { const n = $(el).attr('name'); if (n) payload[n] = $(el).attr('value') || '' })
  const urlField = Object.keys(payload).find((k) => !payload[k])
  if (!urlField) return null
  payload[urlField] = url
  const cookies = (home.headers?.['set-cookie'] || []).map((c) => String(c).split(';')[0]).join('; ')
  const res = await axios.post('https://musicaldown.com/download', new URLSearchParams(payload).toString(), {
    timeout: 60000,
    headers: { 'user-agent': UA_MOBILE, 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', cookie: cookies, origin: 'https://musicaldown.com', referer: 'https://musicaldown.com/' },
    validateStatus: () => true
  })
  if (typeof res.data !== 'string') return null
  const $$ = cheerio.load(res.data)
  const links = []
  $$('a.download').each((_, el) => { const href = $$(el).attr('href'); if (href) links.push(href) })
  if (!links.length) return null
  return { title: $$('.video-desc').text().trim(), author: $$('.video-author b').text().trim(), username: '', duration: 0, views: 0, likes: 0, video: links[0], music: '', images: [] }
}

function caption(d) {
  const lines = []
  if (d.title) lines.push(`🎬 ${String(d.title).slice(0, 80)}`)
  if (d.author) lines.push(`👤 ${d.author}${d.username ? ` (@${d.username})` : ''}`)
  const meta = []
  if (d.duration) meta.push(`⏱️ ${d.duration} dtk`)
  if (d.views) meta.push(`👁️ ${d.views}`)
  if (d.likes) meta.push(`❤️ ${d.likes}`)
  if (meta.length) lines.push(meta.join(' · '))
  lines.push('📥 via TikTok V3')
  return lines.join('\n')
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`🎵 *TikTok V3*\n\nContoh: ${p}tiktokv3 <link TikTok>`)
  if (!/^https?:\/\/\S+$/i.test(arg) || !/tiktok\.com/i.test(arg)) return m.reply('❌ Kirim link TikTok yang valid.')
  const engines = [ikyyDl, tikwmDl, musicalDownDl]
  const tried = []
  for (const engine of engines) {
    let d = null
    try { d = await engine(arg) } catch (e) { tried.push(`${engine.name}: ${String(e?.message || e).slice(0, 60)}`); continue }
    if (!d) { tried.push(`${engine.name}: tidak ada media`); continue }
    try {
      const cap = caption(d)
      if (d.images.length) {
        for (const u of d.images.slice(0, 10)) {
          const buf = await fetchBuffer(u)
          await sock.sendMessage(m.chat, { image: buf, caption: cap }, { quoted: m })
        }
        if (d.music) {
          const buf = await fetchBuffer(d.music)
          await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: m })
        }
        return
      }
      if (!d.video) { tried.push(`${engine.name}: tidak ada video`); continue }
      const buf = await fetchBuffer(d.video)
      await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
      return
    } catch (e) {
      tried.push(`${engine.name}: ${String(e?.message || e).slice(0, 80)}`)
    }
  }
  await m.reply(`❌ TikTok V3 gagal — semua resolver sedang tidak bisa mengambil video ini.\n(${tried.join(' | ').slice(0, 300)})`)
}

handler.command = ['tiktokv3', 'tt3', 'ttdl3', 'ti3']
handler.help = ['tiktokv3 <link>']
handler.tags = ['downloader']

module.exports = handler