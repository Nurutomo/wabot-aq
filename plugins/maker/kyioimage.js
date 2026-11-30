// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-kyioimage.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-kyioimage.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-kyioimage.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: tabel KyioAPI kategori Image (api.kyio.web.id, free tanpa key).
// Yang MASIH JALAN dari VPS (diprobe 2026-11-29): kyiozimage (teks -> gambar),
// kyiotoanime, kyiotext2img (429 sesekali karena limit 10 RPM bersama).
// Yang DIBUANG (403 PREMIUM_REQUIRED, butuh key berbayar): kyionanobanana2,
// kyiotoghibli, kyiobotak, kyiotocewek, kyiotocowok, kyiotoreal.
// Catatan: endpoint toanime Kyio ternyata hanya mengembalikan URL Pollinations
// generik (tidak memakai foto input), jadi di sini toanime dikerjakan langsung
// via Pollinations img2img dengan foto asli pengguna.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const KYIO = 'https://api.kyio.web.id'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

async function fetchBuf (url, timeout = 60000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  return Buffer.from(r.data)
}

async function uploadCatbox (buf, filename = 'foto.jpg') {
  const fd = new FormData()
  fd.append('reqtype', 'fileupload')
  fd.append('fileToUpload', new Blob([buf], { type: 'image/jpeg' }), filename)
  const r = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) })
  const u = String(await r.text()).trim()
  if (!r.ok || !/^https?:\/\//.test(u)) throw new Error('upload gambar gagal')
  return u
}

async function quotedImageUrl (m, text) {
  const um = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (um) return um[0]
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const b = await q.download()
    if (b && b.length > 1000) return uploadCatbox(Buffer.from(b))
  }
  if (typeof m.download === 'function') {
    const b = await m.download()
    if (b && b.length > 1000) return uploadCatbox(Buffer.from(b))
  }
  return null
}

async function pollImage (prompt, imageUrl) {
  const u = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(String(prompt).slice(0, 800))
  const p = new URLSearchParams({ model: 'flux', width: '1024', height: '1024', nologo: 'true', seed: String(Math.floor(Math.random() * 1000000)) })
  if (imageUrl) p.set('image', imageUrl)
  // Free tier Pollinations: 1 gambar / 45 detik per IP server (dipakai semua
  // worker) — 402/429 di-retry dengan backoff 10/20/45 detik.
  const delays = [10000, 20000, 45000]
  let last = null
  for (let i = 0; i < 4; i++) {
    try {
      const r = await axios.get(u + '?' + p.toString(), { responseType: 'arraybuffer', timeout: 120000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 && r.data && r.data.length > 5000) return Buffer.from(r.data)
      last = new Error('gambar gagal (HTTP ' + r.status + ')')
      if (r.status !== 402 && r.status !== 429) break
    } catch (e) { last = e }
    if (i < 3) await new Promise((r) => setTimeout(r, delays[i]))
  }
  throw last || new Error('gambar gagal')
}

async function kyioJsonImage (path, params) {
  const qs = new URLSearchParams(params || {})
  const r = await axios.get(KYIO + path + '?' + qs.toString(), { timeout: 90000, headers: { 'User-Agent': UA }, responseType: 'arraybuffer', validateStatus: () => true })
  if (r.status === 429) throw new Error('KYIO_LIMIT')
  if (r.status === 403) throw new Error('KYIO_PREMIUM')
  if (r.status >= 400) throw new Error('Kyio HTTP ' + r.status)
  const ct = String(r.headers?.['content-type'] || '')
  if (/json/.test(ct)) {
    let d = {}
    try { d = JSON.parse(Buffer.from(r.data).toString('utf8')) } catch {}
    const url = d?.result?.url || (typeof d?.result === 'string' ? d.result : '') || d?.url || ''
    if (!url || !/^https?:\/\//.test(url)) throw new Error('Kyio tidak mengembalikan gambar')
    return fetchBuf(url, 90000)
  }
  if (Buffer.from(r.data).length < 1000) throw new Error('gambar kosong')
  return Buffer.from(r.data)
}

function kyioFail (e) {
  if (String(e?.message || '') === 'KYIO_LIMIT') return '❌ Limit Kyio tercapai (10/menit per server). Tunggu 1 menit lalu coba lagi.'
  if (String(e?.message || '') === 'KYIO_PREMIUM') return '❌ Endpoint ini premium di Kyio (butuh API key berbayar).'
  return '❌ Gagal: ' + String(e?.message || e).slice(0, 200)
}

const config = {
  name: 'kyioimage',
  alias: ['kyiozimage', 'kyiotoanime', 'kyiotext2img', 'kyz', 'kytn', 'kytx'],
  category: 'maker',
  description: 'Kyio Image: ZImage, ToAnime, Text2Img (free tier)',
  usage: '.kyiozimage <prompt gambar>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kytn': 'kyiotoanime', 'kytx': 'kyiotext2img', 'kyz': 'kyiozimage' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
  try {
    if (cmd === 'kyiozimage') {
      if (!q) return m.reply(`🖼️ *Kyio ZImage*\n\nTulis prompt gambarnya.\nContoh: ${prefix}kyiozimage kucing merah duduk di bulan`)
      const buf = await kyioJsonImage('/api/v2/ai/zimage', { q })
      await sock.sendMessage(chatOf(m), { image: buf, caption: '🖼️ ZImage: "' + q.slice(0, 200) + '"' }, { quoted: m })
      return
    }
    if (cmd === 'kyiotext2img') {
      if (!q) return m.reply(`🖼️ *Kyio Text2Img*\n\nTulis prompt gambarnya.\nContoh: ${prefix}kyiotext2img istana di atas awan`)
      const buf = await kyioJsonImage('/api/v2/text2img', { prompt: q })
      await sock.sendMessage(chatOf(m), { image: buf, caption: '🖼️ Text2Img: "' + q.slice(0, 200) + '"' }, { quoted: m })
      return
    }
    // kyiotoanime — edit nyata via Pollinations img2img
    if (!m.quoted && !String(text || '').match(/https?:\/\//)) {
      return m.reply(`🎨 *Kyio ToAnime*\n\nReply foto yang mau diubah jadi anime.\nContoh: kirim foto, balas dengan ${prefix}kyiotoanime`)
    }
    const imgUrl = await quotedImageUrl(m, text)
    if (!imgUrl) return m.reply('❌ Foto tidak ditemukan. Reply foto dulu, atau kirim link gambar (jpg/png).')
    const buf = await pollImage('Turn this photo into anime style, vibrant colors, clean line art, keep the same person, pose and composition', imgUrl)
    await sock.sendMessage(chatOf(m), { image: buf, caption: '🎨 *ToAnime* — selesai' }, { quoted: m })
  } catch (e) {
    return m.reply(kyioFail(e))
  }
}

handler.command = ['kyiozimage', 'kyiotoanime', 'kyiotext2img', 'kytn', 'kytx', 'kyz']
handler.help = ['kyiozimage <prompt>', 'kyiotoanime (reply foto)', 'kyiotext2img <prompt>']
handler.tags = ['maker']

module.exports = handler