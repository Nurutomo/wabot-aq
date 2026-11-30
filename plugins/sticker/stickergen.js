// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-sticker.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-sticker.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-sticker.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi:
//  - aisticker (stickergen/stikerai): teks -> gambar AI -> stiker webp.
//    Rantai asli (nano-banana via callImageGenChain) tidak dipakai; di sini
//    Pollinations image (flux) + sharp ke webp. Flag hd/2k/4k -> upscale 2x.
//    Alias 'aisticker' DIBUANG: sudah dipakai plugin lama (target-commands).
//  - smemev2: teks atas|bawah di atas foto reply (gaya meme klasik) -> stiker.
//    Digambar dengan @napi-rs/canvas (font tebal + outline hitam).
//  - stickerfilter (sfilter): filter pada stiker/foto reply (blur, grayscale,
//    invert, sepia, circle) -> stiker. @napi-rs/canvas, lokal.
//  - stikergrid: gabung 2-4 foto jadi satu stiker kolase. Asli memakai sesi
//    (kirim foto satu-satu setelah command) yang butuh hook pesan — tidak
//    tersedia untuk plugin foreign command-only. Di sini bentuk command-only:
//    .stikergrid <url1> <url2> [url3] [url4] (foto reply dihitung satu).
const axios = require('axios')
const sharp = require('sharp')
const { createCanvas, loadImage } = require('@napi-rs/canvas')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

async function fetchBuf (url, timeout = 60000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  return Buffer.from(r.data)
}

async function quotedBuf (m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const b = await q.download()
    if (b && b.length > 1000) return Buffer.from(b)
  }
  if (typeof m.download === 'function') {
    const b = await m.download()
    if (b && b.length > 1000) return Buffer.from(b)
  }
  return null
}

async function toSticker (buf, size = 512) {
  return sharp(buf).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toBuffer()
}

async function pollImage (prompt) {
  const u = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(String(prompt).slice(0, 800))
  const p = new URLSearchParams({ model: 'flux', width: '1024', height: '1024', nologo: 'true', seed: String(Math.floor(Math.random() * 1000000)) })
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

function wrapText (ctx, text, maxWidth) {
  const words = String(text).split(/\s+/)
  const lines = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

async function memeSticker (imgBuf, top, bottom) {
  const img = await loadImage(imgBuf)
  const W = Math.min(img.width, 1024)
  const H = Math.round((img.height * W) / img.width)
  const cv = createCanvas(W, H)
  const ctx = cv.getContext('2d')
  ctx.drawImage(img, 0, 0, W, H)
  const draw = (txt, isTop) => {
    if (!txt) return
    const t = String(txt).toUpperCase()
    let size = Math.floor(W / 8)
    const setFont = (s) => { ctx.font = `bold ${s}px "DejaVu Sans", sans-serif` }
    setFont(size)
    let lines = wrapText(ctx, t, W - 20)
    while (lines.length * size * 1.1 > H * 0.3 && size > 14) { size = Math.floor(size * 0.85); setFont(size); lines = wrapText(ctx, t, W - 20) }
    ctx.textAlign = 'center'
    ctx.textBaseline = isTop ? 'top' : 'bottom'
    ctx.lineWidth = Math.max(2, size / 12)
    ctx.strokeStyle = '#000'
    ctx.fillStyle = '#fff'
    const lh = size * 1.1
    const y0 = isTop ? 8 : H - 8 - (lines.length - 1) * lh
    lines.forEach((l, i) => {
      const y = isTop ? y0 + i * lh : y0 + i * lh
      ctx.strokeText(l, W / 2, y)
      ctx.fillText(l, W / 2, y)
    })
  }
  draw(top, true)
  draw(bottom, false)
  return Buffer.from(await cv.encode('png'))
}

const FILTERS = ['blur', 'grayscale', 'invert', 'sepia', 'circle']
async function filterSticker (imgBuf, filter) {
  const img = await loadImage(imgBuf)
  const W = Math.min(img.width, 1024)
  const H = Math.round((img.height * W) / img.width)
  const cv = createCanvas(W, H)
  const ctx = cv.getContext('2d')
  if (filter === 'circle') {
    ctx.beginPath()
    ctx.arc(W / 2, H / 2, Math.min(W, H) / 2, 0, Math.PI * 2)
    ctx.clip()
  }
  if (filter === 'blur') { try { ctx.filter = 'blur(6px)' } catch {} }
  ctx.drawImage(img, 0, 0, W, H)
  try { ctx.filter = 'none' } catch {}
  if (['grayscale', 'invert', 'sepia'].includes(filter)) {
    const data = ctx.getImageData(0, 0, W, H)
    const px = data.data
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i]
      const g = px[i + 1]
      const b = px[i + 2]
      if (filter === 'grayscale') {
        const v = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
        px[i] = px[i + 1] = px[i + 2] = v
      } else if (filter === 'invert') {
        px[i] = 255 - r; px[i + 1] = 255 - g; px[i + 2] = 255 - b
      } else {
        px[i] = Math.min(255, Math.round(0.393 * r + 0.769 * g + 0.189 * b))
        px[i + 1] = Math.min(255, Math.round(0.349 * r + 0.686 * g + 0.168 * b))
        px[i + 2] = Math.min(255, Math.round(0.272 * r + 0.534 * g + 0.131 * b))
      }
    }
    ctx.putImageData(data, 0, 0)
  }
  return Buffer.from(await cv.encode('png'))
}

const config = {
  name: 'stickergen',
  alias: ['stikerai', 'smemev2', 'sfilter', 'stickerfilter', 'stikergrid', 'stn', 'stii', 'smem', 'sf', 'std'],
  category: 'sticker',
  description: 'Stiker AI, meme, filter, dan grid kolase',
  usage: '.stickergen <deskripsi>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'sf': 'sfilter', 'smem': 'smemev2', 'std': 'stikergrid', 'stii': 'stikerai', 'stn': 'stickergen' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  if (!sock) return m.reply('❌ Tidak bisa kirim stiker (sock tidak tersedia).')

  try {
    if (cmd === 'stickergen' || cmd === 'stikerai') {
      if (!q) return m.reply(`🎨 *Stiker AI*\n\nTulis deskripsinya.\nContoh: ${prefix}stickergen kucing astronot lucu\nTambah hd / 2k / 4k untuk ukuran lebih besar.`)
      const hd = /\b(hd2|2k|4k|hd)\b/i.test(q)
      const prompt = q.replace(/\b(hd2|2k|4k|hd)\b/gi, ' ').replace(/\s+/g, ' ').trim()
      const styled = `Cute die-cut sticker illustration of: ${prompt}. White background, centered composition filling the frame, thick outline, high quality, detailed, no text, square format.`
      const img = await pollImage(styled)
      const webp = await toSticker(img, hd ? 1024 : 512)
      await sock.sendMessage(chatOf(m), { sticker: webp }, { quoted: m })
      return
    }

    if (cmd === 'smemev2') {
      if (!m.quoted && !String(text || '').match(/https?:\/\//)) {
        return m.reply(`😂 *Smeme*\n\nReply foto/stiker + tulis teks atas|bawah.\nContoh: ${prefix}smemev2 ketika|kamu lupa`)
      }
      const parts = String(q || '').split('|')
      const top = (parts[0] || '').trim()
      const bottom = (parts[1] || '').trim()
      if (!top && !bottom) return m.reply(`😂 *Smeme*\n\nFormat: ${prefix}smemev2 <atas>|<bawah>\nContoh: ${prefix}smemev2 ketika|kamu lupa`)
      let buf = null
      const um = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
      if (um) buf = await fetchBuf(um[0])
      else buf = await quotedBuf(m)
      if (!buf) return m.reply('❌ Foto/stiker tidak ditemukan. Reply foto atau stiker dulu.')
      const png = await memeSticker(buf, top, bottom)
      const webp = await toSticker(png)
      await sock.sendMessage(chatOf(m), { sticker: webp }, { quoted: m })
      return
    }

    if (cmd === 'sfilter' || cmd === 'stickerfilter') {
      const f = (q || '').toLowerCase().split(/\s+/)[0]
      if (!FILTERS.includes(f)) {
        return m.reply(`🎛️ *Sticker Filter*\n\nFilter: ${FILTERS.join(', ')}\nContoh: ${prefix}stickerfilter grayscale (reply foto/stiker)`)
      }
      let buf = null
      const um = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
      if (um) buf = await fetchBuf(um[0])
      else buf = await quotedBuf(m)
      if (!buf) return m.reply('❌ Foto/stiker tidak ditemukan. Reply foto atau stiker dulu.')
      const png = await filterSticker(buf, f)
      const webp = await toSticker(png)
      await sock.sendMessage(chatOf(m), { sticker: webp }, { quoted: m })
      return
    }

    // stikergrid — command-only: 2-4 URL gambar (foto reply dihitung satu)
    const urls = (String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/gi) || []).slice(0, 4)
    let bufs = []
    for (const u of urls) {
      try { bufs.push(await fetchBuf(u)) } catch {}
    }
    if (bufs.length < 2) {
      const qb = await quotedBuf(m)
      if (qb) bufs = [qb, ...bufs]
    }
    if (bufs.length < 2) {
      return m.reply(`🧩 *Stiker Grid*\n\nKirim 2-4 link gambar dalam satu perintah (boleh + reply 1 foto).\nContoh: ${prefix}stikergrid <link1> <link2>\n\nCatatan: versi ini tidak memakai sesi kirim-foto-berturutan (butuh hook pesan yang tidak tersedia untuk plugin ini).`)
    }
    bufs = bufs.slice(0, 4)
    const tiles = []
    for (const b of bufs) {
      tiles.push(await sharp(b).resize(512, 512, { fit: 'cover' }).jpeg({ quality: 88 }).toBuffer())
    }
    const n = tiles.length
    const cols = n === 2 ? 2 : 2
    const rows = n <= 2 ? 1 : 2
    const W = cols * 512
    const H = rows * 512
    const composites = tiles.map((t, i) => ({ input: t, left: (i % cols) * 512, top: Math.floor(i / cols) * 512 }))
    if (n === 3) composites.push({ input: await sharp({ create: { width: 512, height: 512, channels: 3, background: '#ffffff' } }).jpeg().toBuffer(), left: 512, top: 512 })
    const grid = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } }).composite(composites).jpeg({ quality: 90 }).toBuffer()
    const webp = await toSticker(grid)
    await sock.sendMessage(chatOf(m), { sticker: webp }, { quoted: m })
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['stickergen', 'stikerai', 'smemev2', 'sfilter', 'stickerfilter', 'stikergrid', 'sf', 'smem', 'std', 'stii', 'stn']
handler.help = ['stickergen <deskripsi>', 'smemev2 <atas>|<bawah> (reply foto)', 'stickerfilter <filter> (reply foto)', 'stikergrid <url1> <url2> [url3] [url4]']
handler.tags = ['sticker']

module.exports = handler