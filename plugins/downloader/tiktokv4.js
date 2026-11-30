// Migrated from plugins-foreign/rara-rewrite/rara-dl-tiktokv4.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-tiktokv4.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-tiktokv4.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/tiktokv4.js): .tiktokv4/.ttv4 — unduh
// video TikTok (tanpa watermark) + caption judul/author. Referensi memakai
// IkyyXD endpoint tiktokv4. Rewrite memakai rantai tanpa key (ditulis dari
// nol): IkyyXD all-in-one → TikWM API → MusicalDown (form GET /en lalu
// POST /download); unduhan gagal di satu mesin lanjut ke mesin berikut.
// Validasi media menolak halaman HTML (bukan file video).
// CATATAN SMOKE 2026-11-29: semua resolver TikTok sedang down dari VPS —
// pengiriman video live BELUM terbukti; smoke membuktikan jalur error jelas.
const axios = require('axios')
const cheerio = require('cheerio')

const TIKWM = 'https://www.tikwm.com/api/'
const IKYY = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const UA_MOBILE = 'Mozilla/5.0 (Linux; Android 15; SM-F958 Build/AP3A.240905.015) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.6723.86 Mobile Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'tiktokv4',
  alias: ['ttv4', 'ti4'],
  category: 'download',
  description: 'Download video TikTok tanpa watermark (v4)',
  usage: '.tiktokv4 <link TikTok>'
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
  if (res.status >= 400) throw new Error(`unduh video HTTP ${res.status}`)
  const buf = Buffer.from(res.data || [])
  if (buf.length < 500) throw new Error('file video kosong/tidak valid')
  assertMedia(buf, res.headers?.['content-type'])
  return buf
}

async function ikyyDl(url) {
  const res = await axios.get(IKYY, { params: { url }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const r = res.data?.result
  if (!res.data?.status || !r || r.error || !Array.isArray(r.medias) || !r.medias.length) return null
  const video = r.medias.find((x) => x.type === 'video') || r.medias[0]
  return { title: r.title || 'TikTok', author: r.author || '', video: video.url }
}

async function tikwmDl(url) {
  const res = await axios.get(TIKWM, { params: { url }, timeout: 90000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const d = res.data?.data
  if (!d || !d.play) return null
  return { title: d.title || 'TikTok', author: d.author?.nickname || '', video: d.play }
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
  return { title: $$('.video-desc').text().trim() || 'TikTok', author: $$('.video-author b').text().trim(), video: links[0] }
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`🎵 *TikTok V4*\n\nContoh: ${p}tiktokv4 <link TikTok>`)
  if (!/^https?:\/\/\S+$/i.test(arg) || !/tiktok\.com/i.test(arg)) return m.reply('❌ Kirim link TikTok yang valid.')
  const tried = []
  for (const engine of [ikyyDl, tikwmDl, musicalDownDl]) {
    let d = null
    try { d = await engine(arg) } catch (e) { tried.push(`${engine.name}: ${String(e?.message || e).slice(0, 60)}`); continue }
    if (!d?.video) { tried.push(`${engine.name}: tidak ada video`); continue }
    try {
      const buf = await fetchBuffer(d.video)
      const cap = `🎬 ${String(d.title).slice(0, 80)}${d.author ? `\n👤 ${d.author}` : ''}\n📥 via TikTok V4`
      await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: cap }, { quoted: m })
      return
    } catch (e) { tried.push(`${engine.name}: ${String(e?.message || e).slice(0, 80)}`) }
  }
  await m.reply(`❌ TikTok V4 gagal — semua resolver sedang tidak bisa mengambil video ini.\n(${tried.join(' | ').slice(0, 300)})`)
}

handler.command = ['tiktokv4', 'ttv4', 'ti4']
handler.help = ['tiktokv4 <link>']
handler.tags = ['downloader']

module.exports = handler