// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-enhance.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-enhance.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-enhance.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: enhance2 — tingkatkan kualitas foto/video (reply media).
// Backend asli (api.zeks.xyz/api/enhance) tidak bisa dipakai dari VPS
// (diprobe 2026-11-29: 301 Cloudflare, POST dialihkan). Di sini enhance
// lokal 100% dengan sharp (sudah terpasang di VPS): upscale 2x + sharpen +
// normalisasi + sedikit penajaman warna. Tanpa API, tanpa key.
const sharp = require('sharp')
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

async function fetchBuf (url, timeout = 60000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  return Buffer.from(r.data)
}

async function quotedBuf (m, text) {
  const um = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (um) return fetchBuf(um[0])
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

const config = {
  name: 'enhance2',
  alias: [, 'nh'],
  category: 'ai',
  description: 'Tingkatkan kualitas foto (upscale + sharpen, lokal)',
  usage: '.enhance2 (reply foto)'
}

async function handler (m, ctx) {
  const { text, usedPrefix } = ctx
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  if (!m.quoted && !String(text || '').match(/https?:\/\//)) {
    return m.reply(`✨ *Enhance Foto*\n\nReply foto yang mau ditingkatkan kualitasnya.\nContoh: kirim foto, lalu balas dengan ${prefix}enhance2\n\nBisa juga: ${prefix}enhance2 <link gambar>`)
  }
  try {
    const buf = await quotedBuf(m, text)
    if (!buf) return m.reply('❌ Foto tidak ditemukan. Reply foto dulu, atau kirim link gambar (jpg/png).')
    const meta = await sharp(buf).metadata()
    const w = Math.min((meta.width || 512) * 2, 2048)
    const out = await sharp(buf)
      .resize(w, null, { withoutEnlargement: false })
      .sharpen({ sigma: 1.2 })
      .normalise()
      .modulate({ brightness: 1.03, saturation: 1.12 })
      .jpeg({ quality: 92 })
      .toBuffer()
    if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
    await sock.sendMessage(chatOf(m), { image: out, caption: `✨ *Enhance selesai*\nUkuran: ${meta.width || '?'}x${meta.height || '?'} → ${w}px (lebar)` }, { quoted: m })
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['enhance2', 'nh']
handler.help = ['enhance2 (reply foto)']
handler.tags = ['ai']

module.exports = handler