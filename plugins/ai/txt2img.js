// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-txt2img.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-txt2img.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-txt2img.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: gptimage, ikyy-text2img, photiu — teks -> gambar AI.
// Backend asli (api.ikyyxd.my.id/ai/gptimage) mati dari VPS (diprobe 2026-11-29:
// "Semua API sedang limit / error"). Di sini: Pollinations image (flux),
// terverifikasi live dari VPS (HTTP 200 image/jpeg).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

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

const LABELS = {
  gptimage: 'GPT Image',
  'ikyy-text2img': 'Text2Img',
  photiu: 'Photiu'
}

const config = {
  name: 'gptimage',
  alias: ['ikyy-text2img', 'photiu', 'gpti', 'ik'],
  category: 'ai',
  description: 'Generate gambar dari teks (GPT Image / Text2Img / Photiu)',
  usage: '.gptimage <deskripsi gambar>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'gpti': 'gptimage', 'ik': 'ikyy-text2img' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  if (!q) return m.reply(`🖼️ *${LABELS[cmd] || 'Text2Img'}*\n\nTulis deskripsi gambarnya.\nContoh: ${prefix}${cmd} kucing merah duduk di atas bulan`)
  try {
    const buf = await pollImage(q)
    if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
    await sock.sendMessage(chatOf(m), { image: buf, caption: `🖼️ *${LABELS[cmd] || 'Text2Img'}*\n"${q.slice(0, 200)}"` }, { quoted: m })
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['gptimage', 'ikyy-text2img', 'photiu', 'gpti', 'ik']
handler.help = ['gptimage <deskripsi>', 'ikyy-text2img <deskripsi>', 'photiu <deskripsi>']
handler.tags = ['ai']

module.exports = handler