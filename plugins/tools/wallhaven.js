// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-wallhaven.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-wallhaven.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-wallhaven.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/wallpaperwallhaven.js): .wh/.wallpaperwallhaven
// <kata kunci> [hd|2k|4k|mobile] | .wh random | .wh anime <karakter> —
// cari wallpaper di Wallhaven (wallhaven.cc/api/v1/search, gratis tanpa
// key), kirim 1 gambar + info resolusi/kategori. Kategori anime = 010.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const API = 'https://wallhaven.cc/api/v1/search'
const ATLEAST = { hd: '1920x1080', '2k': '2560x1440', '4k': '3840x2160' }

const config = {
  name: 'wallpaperwallhaven',
  alias: ['wh', 'wll'],
  category: 'tools',
  description: 'Cari wallpaper Wallhaven (anime/umum, HD-4K)',
  usage: '.wh <kata kunci> [hd|2k|4k|mobile]'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!raw) {
    return m.reply(`🖼️ *Wallhaven Wallpaper*\n\nCara pakai:\n${p}wh <kata kunci> — Cari wallpaper\n${p}wh anime <karakter> — Wallpaper anime\n${p}wh <kata kunci> hd — HD 1920x1080+\n${p}wh <kata kunci> 4k — 4K\n${p}wh <kata kunci> mobile — Rasio portrait\n${p}wh random — Acak\n${p}wh anime random — Anime acak`)
  }
  const words = raw.split(/\s+/)
  let anime = false
  let mobile = false
  let atleast = ''
  let random = false
  const queryWords = []
  for (const w of words) {
    const lw = w.toLowerCase()
    if (lw === 'anime') anime = true
    else if (lw === 'mobile') mobile = true
    else if (lw === 'random') random = true
    else if (ATLEAST[lw]) atleast = ATLEAST[lw]
    else queryWords.push(w)
  }
  const query = queryWords.join(' ')
  try {
    const params = { purity: '100', sorting: random ? 'random' : 'relevance', categories: anime ? '010' : '111', page: 1 }
    if (query) params.q = query
    if (atleast) params.atleast = atleast
    if (mobile) params.ratios = '9x16,9x18,9x19.5,10x16'
    const res = await axios.get(API, { params, timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (res.status !== 200) throw new Error(`Wallhaven HTTP ${res.status}`)
    const items = Array.isArray(res.data?.data) ? res.data.data : []
    if (!items.length) return m.reply(`🖼️ *Wallhaven*\n\nTidak ada wallpaper untuk "${query || 'random'}"${anime ? ' (anime)' : ''}.\nCoba kata kunci lain.`)
    const pick = items[Math.floor(Math.random() * Math.min(items.length, 10))]
    const imgUrl = pick.path
    const img = await axios.get(imgUrl, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (img.status !== 200) throw new Error(`Unduh gambar HTTP ${img.status}`)
    const buf = Buffer.from(img.data || [])
    const type = String(img.headers?.['content-type'] || '').toLowerCase()
    if (buf.length < 1000 || !/image/.test(type)) throw new Error('server tidak mengembalikan gambar')
    const caption = `🖼️ *Wallhaven Wallpaper*\n\nKata kunci: ${query || 'random'}${anime ? ' (anime)' : ''}\nResolusi: ${pick.resolution || '-'}\nKategori: ${pick.category || '-'}\nSumber: wallhaven.cc`
    await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
  } catch (e) {
    await m.reply(`🖼️ *Wallhaven*\n\nError: ${String(e?.message || e).slice(0, 150)}`)
  }
}

handler.command = ['wallpaperwallhaven', 'wh', 'wll']
handler.help = ['wh <kata kunci>']
handler.tags = ['tools']

module.exports = handler