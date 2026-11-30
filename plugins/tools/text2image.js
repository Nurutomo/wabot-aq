// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-text2image.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-text2image.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-text2image.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/text2image.js): .text2image/.txt2img
// <prompt> — hasilkan gambar dari deskripsi teks via Pollinations
// (image.pollinations.ai, gratis tanpa key), kirim sebagai gambar +
// caption prompt. Validasi: tolak respons HTML/bukan-gambar.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 20 * 1024 * 1024

const config = {
  name: 'text2image',
  alias: ['txt2img', 'txt2', 'txg'],
  category: 'tools',
  description: 'Generate gambar dari deskripsi teks (Pollinations)',
  usage: '.text2image <prompt>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const prompt = String(ctx.text ?? m.text ?? '').trim().slice(0, 400)
  if (!prompt) return m.reply(`🎨 *Text to Image*\n\nMasukkan deskripsi gambar yang ingin dibuat!\n\nContoh: ${p}text2image a cute cat playing guitar`)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`
    const res = await axios.get(url, {
      responseType: 'arraybuffer', timeout: 90000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES,
      headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
    const type = String(res.headers?.['content-type'] || '').toLowerCase()
    const buf = Buffer.from(res.data || [])
    if (buf.length < 1000 || !/image/.test(type)) throw new Error('server tidak mengembalikan gambar')
    await sock.sendMessage(m.chat, { image: buf, caption: `🎨 *Text to Image*\n\nPrompt: ${prompt}` }, { quoted: m })
  } catch (e) {
    await m.reply(`🎨 *Text to Image*\n\n❌ Gagal menghasilkan gambar: ${String(e?.message || e).slice(0, 150)}`)
  }
}

handler.command = ['text2image', 'txt2img', 'txg', 'txt2']
handler.help = ['text2image <prompt>']
handler.tags = ['tools']

module.exports = handler