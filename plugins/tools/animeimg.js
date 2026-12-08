// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-animeimg.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-animeimg.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-animeimg.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/animeimg.js): .animeimg <kategori> —
// ambil 1 gambar anime SFW acak dari nekos.life (api/v2/img/<kategori>,
// gratis tanpa key). Kategori: waifu, neko, avatar, wallpaper, cuddle,
// hug, kiss, pat, tickle, smug. GIF dikirim sebagai video gifPlayback.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const API = 'https://nekos.life/api/v2/img'
const CATEGORIES = [
  { tag: 'waifu', label: 'Waifu', desc: 'Gambar waifu anime' },
  { tag: 'neko', label: 'Neko', desc: 'Gambar neko (kucing) anime' },
  { tag: 'avatar', label: 'Avatar', desc: 'Avatar anime' },
  { tag: 'wallpaper', label: 'Wallpaper', desc: 'Wallpaper anime HD' },
  { tag: 'cuddle', label: 'Cuddle', desc: 'GIF cuddle anime' },
  { tag: 'hug', label: 'Hug', desc: 'GIF hug anime' },
  { tag: 'kiss', label: 'Kiss', desc: 'GIF kiss anime' },
  { tag: 'pat', label: 'Pat', desc: 'GIF pat anime' },
  { tag: 'tickle', label: 'Tickle', desc: 'GIF tickle anime' },
  { tag: 'smug', label: 'Smug', desc: 'GIF smug anime' }
]

const config = {
  name: 'animeimg',
  alias: ['nmmg'],
  category: 'tools',
  description: 'Gambar anime acak (SFW) dari nekos.life',
  usage: '.animeimg <kategori>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const input = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0] || ''
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!input) {
    const list = CATEGORIES.map((c, i) => `${i + 1}. \`${p}animeimg ${c.tag}\` - ${c.desc}`).join('\n')
    return m.reply(`🖼️ *Anime Image Search*\n\nSource: nekos.life API (gratis, SFW)\n\nKategori tersedia:\n${list}`)
  }
  const cat = CATEGORIES.find((c) => c.tag === input)
  if (!cat) return m.reply(`❌ Kategori tidak ditemukan!\n\nKategori: ${CATEGORIES.map((c) => c.tag).join(', ')}`)
  try {
    const res = await axios.get(`${API}/${cat.tag}`, { timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (res.status !== 200 || !res.data?.url) throw new Error(`API error: HTTP ${res.status}`)
    const imageUrl = res.data.url
    const img = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (img.status !== 200) throw new Error('Gagal download gambar')
    const buf = Buffer.from(img.data || [])
    if (buf.length < 500) throw new Error('Gambar kosong/tidak valid')
    const caption = `🖼️ *Anime Image*\n\nKategori: ${cat.label}\nSource: nekos.life`
    if (/\.gif(\?|$)/i.test(imageUrl)) {
      await sock.sendMessage(m.chat, { video: buf, gifPlayback: true, caption }, { quoted: m })
    } else {
      await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
    }
  } catch (e) {
    await m.reply(`🖼️ *Anime Image*\n\nError: ${String(e?.message || e).slice(0, 150)}`)
  }
}

handler.command = ['animeimg', 'nmmg']
handler.help = ['animeimg <kategori>']
handler.tags = ['tools']

module.exports = handler