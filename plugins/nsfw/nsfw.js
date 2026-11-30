// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-nsfw.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-nsfw.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-nsfw.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: animespank, gifblowjob (blowjob), gasm — gambar/GIF
// anime dewasa acak dari nekos.life (keyless, terverifikasi live dari VPS
// untuk spank & gasm 2026-11-29; blowjob dicoba ulang di smoke).
// PREMIUM-ONLY: handler.premium = true (ditegakkan dispatcher).
// Yang TIDAK ditulis ulang di batch ini: hentai-neko (endpoint nekos 500
// berulang), hentai-waifu & hentai-video (api.waifu.pics tidak terjangkau
// dari VPS), xnxxdl/xnxxsearch/xnxx2/mangasearch (siputzx 404 "route not
// found"), zeldlnsfw & zbetterwaifu (butuh key ZelAPI), remove-clothes v1/v2
// (SKIP — undressing non-konsensual).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

const ENDPOINTS = {
  animespank: { url: 'https://nekos.life/api/v2/img/spank', label: 'Anime Spank' },
  gasm: { url: 'https://nekos.life/api/v2/img/gasm', label: 'Gasm' }
}

async function fetchMedia (apiUrl) {
  let last = null
  for (let i = 0; i < 3; i++) {
    try {
      const r = await axios.get(apiUrl, { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 && r.data?.url) {
        const mediaUrl = r.data.url
        const m = await axios.get(mediaUrl, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
        if (m.status === 200 && m.data && m.data.length > 1000) return { buf: Buffer.from(m.data), url: mediaUrl, ct: String(m.headers?.['content-type'] || '') }
        last = new Error('media kosong')
      } else {
        last = new Error('API HTTP ' + r.status)
      }
    } catch (e) { last = e }
    await new Promise((r) => setTimeout(r, 1500))
  }
  throw last || new Error('gagal ambil media')
}

const config = {
  name: 'animespank',
  alias: ['gasm', 'nms'],
  category: 'nsfw',
  description: 'NSFW anime acak (premium only)',
  usage: '.animespank'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'nms': 'animespank' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command } = ctx
  const cmd = String(command || '').toLowerCase()
  const ep = ENDPOINTS[cmd] || ENDPOINTS.animespank
  const sock = getSock(ctx)
  if (!sock) return m.reply('❌ Tidak bisa kirim media (sock tidak tersedia).')
  try {
    const media = await fetchMedia(ep.url)
    const isGif = /\.gif/i.test(media.url) || /gif/.test(media.ct)
    if (isGif) {
      await sock.sendMessage(chatOf(m), { video: media.buf, gifPlayback: true, caption: `🔞 *${ep.label}* (premium)` }, { quoted: m })
    } else {
      await sock.sendMessage(chatOf(m), { image: media.buf, caption: `🔞 *${ep.label}* (premium)` }, { quoted: m })
    }
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['animespank', 'gasm', 'nms']
handler.help = ['animespank', 'gasm']
handler.tags = ['nsfw']
handler.premium = true

module.exports = handler