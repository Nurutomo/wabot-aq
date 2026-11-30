// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-photoB.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-photoB.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-photoB.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: toblur/tovintage (convert/toblur.js, tovintage.js) —
// DROPPED: api-faa.my.id mati (blurwajah 500 "Internal server error",
// vintage 404 route tidak ditemukan; dibuktikan curl dari VPS 2026-11-29,
// dua URL berbeda). Efek vintage tetap tersedia via .photofilter vintage.
// reminiv3 (tools/reminiv3.js) — enhance gambar via Pollinations image
// (publik, tanpa key; flakiness 402/429 ditangani retry); unblurimg
// (tools/unblurimg.js) — unblur & upscale via api.unblurimage.ai (publik,
// tanpa token; alur create-job → poll → unduh); upscaler (tools/upscaler.js)
// — upscale 2x (referensi ternyata hanya mengirim ulang gambar asli;
// rewrite ini benar-benar upscale via sharp); toprompt (tools/toprompt.js) —
// deskripsikan gambar jadi prompt AI via imageprompt.org (publik, tanpa key).
// Ditulis dari nol.
const sharp = require('sharp')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
async function getMedia(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') { try { const b = await q.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  if (typeof m.download === 'function') { try { const b = await m.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  return null
}
async function uploadTmp(buf, filename) {
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'image/jpeg' }), filename || 'image.jpg')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 60000)
  try {
    const res = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form, signal: ctrl.signal })
    const j = await res.json().catch(() => null)
    if (!j?.data?.url) throw new Error('upload tmpfiles gagal')
    return j.data.url
  } finally { clearTimeout(timer) }
}
async function fetchImage(url, ms = 60000) {
  let lastErr = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), ms)
      let res
      try { res = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal }) } finally { clearTimeout(timer) }
      if (res.status === 402 || res.status === 429) { lastErr = new Error('provider sibuk (HTTP ' + res.status + ')'); await sleep(15000 * (attempt + 1)); continue }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const ct = res.headers.get('content-type') || ''
      if (!ct.startsWith('image/')) throw new Error('bukan gambar (content-type: ' + ct + ')')
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 500) throw new Error('gambar hasil terlalu kecil')
      return buf
    } catch (e) { lastErr = e; if (attempt < 2) await sleep(1500 * (attempt + 1)) }
  }
  throw lastErr || new Error('gagal ambil gambar')
}

const config = {
  name: 'reminiv3',
  alias: ['reminiv3', 'unblurimg', 'upscaler', 'toprompt', 'remi', 'nblr', 'pscl', 'topr'],
  category: 'tools',
  description: 'Enhance foto via API publik: HD (Pollinations), unblur, upscale, image-to-prompt',
  usage: '.reminiv3 (reply gambar) | .unblurimg [2x|4x] [v1|v2] (reply gambar) | .upscaler (reply gambar) | .toprompt (reply gambar)'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'nblr': 'unblurimg', 'pscl': 'upscaler', 'remi': 'reminiv3', 'topr': 'toprompt' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const sock = getSock(m, ctx)
  const sendImg = async (buf, caption) => {
    if (!sock) throw new Error('sock tidak tersedia')
    await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
  }

  if (cmd === 'reminiv3') {
    const buf = await getMedia(m)
    if (!buf) return m.reply('✨ *Remini V3*\n\nReply gambar yang mau di-enhance jadi HD.\n\n' + p + 'reminiv3 (reply gambar)')
    try {
      const link = await uploadTmp(buf, 'image.jpg')
      const promptText = 'enhance this image, ultra HD, high resolution, sharp details, 4K quality'
      const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(promptText)
        + '?image=' + encodeURIComponent(link)
        + '&width=1024&height=1024&model=flux&seed=' + Math.floor(Math.random() * 1000000) + '&nologo=true'
      const out = await fetchImage(url, 90000)
      await sendImg(out, '✨ *HD Image V3 - Pollinations AI*\n\nEngine: Pollinations AI (flux)\nSource: image.pollinations.ai')
      return null
    } catch (e) { return m.reply('❌ Remini V3 gagal: ' + String(e?.message || e).slice(0, 120) + '\n\n_Coba lagi nanti — limit gratis Pollinations dipakai bersama._') }
  }

  if (cmd === 'unblurimg') {
    const parts = text.split(/\s+/)
    const scale = parts.includes('4x') ? 4 : 2
    const model = parts.includes('v1') ? 'v1' : parts.includes('v2') ? 'v2' : 'v2'
    const buf = await getMedia(m)
    if (!buf) return m.reply('🔍 *UnblurImage AI*\n\nReply gambar yang mau di-unblur & upscale.\n\n' + p + 'unblurimg [2x|4x] [v1|v2] (reply gambar)')
    if (buf.length < 5 * 1024) return m.reply('🔍 Gambar terlalu kecil (min 5KB). Gunakan gambar yang lebih besar.')
    if (buf.length > 10 * 1024 * 1024) return m.reply('🔍 Gambar terlalu besar (max 10MB).')
    try {
      const baseUrl = 'https://api.unblurimage.ai/api/imgupscaler/' + model + '/ai-image-unblur'
      const { randomBytes } = require('node:crypto')
      const serial = randomBytes(16).toString('hex')
      const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
      const fname = 'Image_' + randomBytes(6).toString('hex') + (isPng ? '.png' : '.jpg')
      const form = new FormData()
      form.append('original_image_file', new Blob([buf], { type: isPng ? 'image/png' : 'image/jpeg' }), fname)
      form.append('scale_factor', String(scale))
      form.append('upscale_type', 'image-upscale')
      const headers = { 'product-serial': serial, 'User-Agent': UA }
      const createRes = await fetch(baseUrl + '/create-job', { method: 'POST', headers, body: form })
      const createText = await createRes.text()
      if (createText.trim().startsWith('<')) throw new Error('API ' + model + ' diblokir (Cloudflare).')
      const createJson = JSON.parse(createText)
      const jobId = createJson?.result?.job_id
      if (!jobId) throw new Error('gagal membuat job: ' + (createJson?.message?.en || JSON.stringify(createJson).slice(0, 120)))
      const ERROR_CODES = [300008, 300009, 300010, 500000]
      const PROCESSING_CODES = [100000, 100001, 300006]
      let outputUrl = null
      for (let i = 0; i < 45; i++) {
        await sleep(2000)
        const pollRes = await fetch(baseUrl + '/get-job/' + jobId, { headers })
        const pollJson = await pollRes.json().catch(() => null)
        if (!pollJson) continue
        if (pollJson.code === 100000 && pollJson.result?.output_url?.[0]) { outputUrl = pollJson.result.output_url[0]; break }
        if (ERROR_CODES.includes(pollJson.code)) throw new Error('API error (code ' + pollJson.code + '): ' + (pollJson.message?.en || 'gagal proses'))
        if (!PROCESSING_CODES.includes(pollJson.code)) throw new Error('API error (code ' + pollJson.code + '): ' + (pollJson.message?.en || JSON.stringify(pollJson).slice(0, 120)))
      }
      if (!outputUrl) throw new Error('job belum selesai setelah 90 detik')
      const out = await fetchImage(outputUrl)
      await sendImg(out, '🔍 *UnblurImage AI*\n\nScale: ' + scale + 'x • Model: ' + model + '\nSource: unblurimage.ai')
      return null
    } catch (e) { return m.reply('❌ UnblurImage gagal: ' + String(e?.message || e).slice(0, 120)) }
  }

  if (cmd === 'upscaler') {
    const buf = await getMedia(m)
    if (!buf) return m.reply('🔎 *Upscaler*\n\nKirim gambar + caption ' + p + 'upscaler\nAtau reply gambar dengan ' + p + 'upscaler\n\nFormat: PNG, JPG, WEBP')
    try {
      const meta = await sharp(buf).metadata()
      const W = meta.width || 512; const H = meta.height || 512
      const out = await sharp(buf).resize(W * 2, H * 2, { kernel: 'lanczos3' }).png().toBuffer()
      await sendImg(out, '🔎 *Upscaler*\n\nEfek: HD/2x (' + W + 'x' + H + ' → ' + (W * 2) + 'x' + (H * 2) + ')\nStatus: success')
      return null
    } catch { return m.reply('❌ Gagal nih, coba lagi ya') }
  }

  if (cmd === 'toprompt') {
    const buf = await getMedia(m)
    if (!buf) return m.reply('💡 *ToPrompt*\n\nReply atau kirim gambar dengan caption ' + p + 'toprompt untuk mendapatkan prompt AI.')
    try {
      const base64 = buf.toString('base64')
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 60000)
      let res
      try {
        res = await fetch('https://imageprompt.org/api/ai/prompts/image', {
          method: 'POST',
          headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10)', 'Content-Type': 'application/json', Origin: 'https://imageprompt.org', Referer: 'https://imageprompt.org/image-to-prompt' },
          body: JSON.stringify({ base64Url: 'data:image/jpeg;base64,' + base64, imageModelId: 0, language: 'en' }),
          signal: ctrl.signal
        })
      } finally { clearTimeout(timer) }
      const j = await res.json().catch(() => null)
      const prompt = j?.prompt || j?.data?.prompt
      if (!prompt) throw new Error(j?.msg || ('HTTP ' + res.status))
      return m.reply('💡 *Image Prompt*\n\n```\n' + String(prompt).slice(0, 1500) + '\n```')
    } catch (e) { return m.reply('❌ Gagal menghasilkan prompt: ' + String(e?.message || e).slice(0, 120)) }
  }

  return m.reply('🖼️ *Photo AI*\n\n' + p + 'reminiv3 (reply gambar)\n' + p + 'unblurimg [2x|4x] (reply gambar)\n' + p + 'upscaler (reply gambar)\n' + p + 'toprompt (reply gambar)')
}

handler.command = ['reminiv3', 'unblurimg', 'upscaler', 'toprompt', 'nblr', 'pscl', 'remi', 'topr']
handler.help = ['reminiv3 (reply gambar)', 'unblurimg [2x|4x] (reply gambar)', 'upscaler (reply gambar)', 'toprompt (reply gambar)']
handler.tags = ['tools']
module.exports = handler