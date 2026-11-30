// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-memegen.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-memegen.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-memegen.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/memegen.js): .memegen list — daftar
// template Imgflip; .memegen <id>|teks1|teks2 / .memegen random|... —
// buat meme dari template. Referensi memakai caption_image Imgflip yang
// butuh akun Imgflip (kredensial di referensi hanya placeholder, tidak bisa
// dipakai) — rewrite memakai jalur lain yang setara dan tanpa login: daftar
// template tetap dari get_memes Imgflip (gratis), lalu teks digambar
// langsung ke gambar template dengan sharp (SVG, gaya Impact: putih,
// outline hitam, atas + bawah). Tanpa key, tanpa akun.
const axios = require('axios')
const sharp = require('sharp')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const LIST_URL = 'https://api.imgflip.com/get_memes'

const config = {
  name: 'memegen',
  alias: ['memegenapi', 'mmg', 'mmgn'],
  category: 'tools',
  description: 'Buat meme dari template Imgflip (tanpa login)',
  usage: '.memegen <id> | teks1 | teks2'
}

let cache = null
let cacheAt = 0

async function getMemes() {
  if (cache && Date.now() - cacheAt < 10 * 60 * 1000) return cache
  const res = await axios.get(LIST_URL, { timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status !== 200 || !res.data?.success || !Array.isArray(res.data?.data?.memes)) throw new Error(`Imgflip HTTP ${res.status}`)
  cache = res.data.data.memes
  cacheAt = Date.now()
  return cache
}

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

async function renderMeme(templateUrl, texts) {
  const img = await axios.get(templateUrl, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (img.status !== 200) throw new Error(`Unduh template HTTP ${img.status}`)
  const src = Buffer.from(img.data || [])
  const meta = await sharp(src).metadata()
  const w = meta.width || 600
  const h = meta.height || 600
  const fontSize = Math.max(24, Math.round(w / 11))
  const wrap = (t) => {
    const words = String(t || '').split(/\s+/)
    const lines = []
    let cur = ''
    const maxChars = Math.max(8, Math.floor(w / (fontSize * 0.55)))
    for (const word of words) {
      if ((cur + ' ' + word).trim().length > maxChars && cur) { lines.push(cur.trim()); cur = word }
      else cur = (cur + ' ' + word).trim()
    }
    if (cur) lines.push(cur)
    return lines.slice(0, 3)
  }
  const topLines = wrap(texts[0] || '')
  const bottomLines = wrap(texts[1] || '')
  const textEls = []
  const lineH = fontSize * 1.15
  topLines.forEach((line, i) => {
    textEls.push(`<text x="${w / 2}" y="${fontSize + i * lineH}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#ffffff" stroke="#000000" stroke-width="${Math.max(2, fontSize / 12)}" paint-order="stroke">${escXml(line.toUpperCase())}</text>`)
  })
  bottomLines.forEach((line, i) => {
    const y = h - 12 - (bottomLines.length - 1 - i) * lineH
    textEls.push(`<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#ffffff" stroke="#000000" stroke-width="${Math.max(2, fontSize / 12)}" paint-order="stroke">${escXml(line.toUpperCase())}</text>`)
  })
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${textEls.join('')}</svg>`
  return sharp(src).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).jpeg({ quality: 90 }).toBuffer()
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const input = String(ctx.text ?? m.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    const memes = await getMemes()
    if (!input || input.toLowerCase() === 'list' || input.toLowerCase() === 'help') {
      const lines = ['😂 *MEME GENERATOR (Imgflip)*', `Total: ${memes.length} template`, '', 'TEMPLATE POPULER:']
      memes.slice(0, 15).forEach((mm, i) => lines.push(`${i + 1}. ${mm.name} (ID: ${mm.id}, ${mm.box_count} teks)`))
      lines.push('', `Cara pakai:\n${p}memegen <id> | teks1 | teks2\n${p}memegen random | teks1 | teks2`, '', 'Contoh:', `${p}memegen 112126428 | Saya | Rara AI`)
      return m.reply(lines.join('\n'))
    }
    const parts = input.split('|').map((s) => s.trim())
    let templateId = parts[0]
    const texts = parts.slice(1)
    if (!texts.length || !texts.some((t) => t)) return m.reply(`❌ Sertakan teks meme.\nContoh: ${p}memegen 112126428 | Saya | Rara AI`)
    let template
    if (templateId.toLowerCase() === 'random') template = memes[Math.floor(Math.random() * memes.length)]
    else template = memes.find((x) => String(x.id) === templateId)
    if (!template) return m.reply(`❌ Template ID "${templateId}" tidak ditemukan.\nKetik ${p}memegen list untuk daftar template.`)
    const out = await renderMeme(template.url, texts)
    await sock.sendMessage(m.chat, { image: out, caption: `😂 *Meme: ${template.name}*` }, { quoted: m })
  } catch (e) {
    await m.reply(`😂 *Meme Generator*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['memegen', 'memegenapi', 'mmg', 'mmgn']
handler.help = ['memegen <id> | teks1 | teks2']
handler.tags = ['tools']

module.exports = handler