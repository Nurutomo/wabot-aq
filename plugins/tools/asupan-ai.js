// Migrated from plugins-foreign/rara-rewrite/rara-otherA-asupan.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-asupan.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-asupan.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (10 file plugins/asupan/*.js): tiap command mengirim satu
// gambar acak bertema — dibuat lewat Pollinations AI image (prompt + seed acak,
// tanpa key) kecuali .profilepic yang memakai DiceBear (avatar dari nama, tanpa
// key). Tabel prompt di bawah ditulis ulang dari nol; gambar diunduh sebagai
// buffer dan divalidasi content-type image (tolak text/html) sebelum dikirim.
// Catatan: gambar adalah hasil generate AI (bukan foto asli orang/benda).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const TABLE = {
  bike: { prompt: 'sport motorcycle aesthetic photo', w: 768, h: 512, label: 'Random Bike' },
  bikepic: { prompt: 'sport motorcycle aesthetic photo', w: 768, h: 512, label: 'Random Bike' },
  car: { prompt: 'luxury sports car aesthetic photo', w: 768, h: 512, label: 'Random Car' },
  carpic: { prompt: 'luxury sports car aesthetic photo', w: 768, h: 512, label: 'Random Car' },
  couplepp: { prompt: 'cute couple anime matching profile picture', w: 512, h: 512, label: 'Couple PP' },
  couplepic: { prompt: 'cute couple anime matching profile picture', w: 512, h: 512, label: 'Couple PP' },
  boneka: { prompt: 'cute doll aesthetic photo', w: 512, h: 768, label: 'Boneka' },
  bonekapic: { prompt: 'cute doll aesthetic photo', w: 512, h: 768, label: 'Boneka' },
  justina: { prompt: 'aesthetic portrait photo of a young woman', w: 512, h: 768, label: 'Justina' },
  justinapic: { prompt: 'aesthetic portrait photo of a young woman', w: 512, h: 768, label: 'Justina' },
  pubg: { prompt: 'PUBG battleground game aesthetic photo', w: 512, h: 768, label: 'PUBG' },
  pubgpic: { prompt: 'PUBG battleground game aesthetic photo', w: 512, h: 768, label: 'PUBG' },
  rosebp: { prompt: 'elegant female K-pop idol aesthetic portrait photo', w: 512, h: 768, label: 'Rose BP' },
  rosebppic: { prompt: 'elegant female K-pop idol aesthetic portrait photo', w: 512, h: 768, label: 'Rose BP' },
  ulzzangboy: { prompt: 'ulzzang boy aesthetic portrait', w: 512, h: 768, label: 'Ulzzang Boy' },
  ulzzangboypic: { prompt: 'ulzzang boy aesthetic portrait', w: 512, h: 768, label: 'Ulzzang Boy' },
  ulzzanggirl: { prompt: 'ulzzang girl aesthetic portrait', w: 512, h: 768, label: 'Ulzzang Girl' },
  ulzzanggirlpic: { prompt: 'ulzzang girl aesthetic portrait', w: 512, h: 768, label: 'Ulzzang Girl' }
}
const COMMANDS = Object.keys(TABLE).concat(['profilepic', 'ppgen'])
const DICE_STYLES = ['avataaars', 'bottts', 'fun-emoji', 'lorelei', 'micah', 'notionists', 'open-peeps', 'personas', 'pixel-art', 'adventurer']

const config = {
  name: 'bike',
  alias: [...COMMANDS.filter((c) => c !== 'bike'), 'bik', 'cpl', 'cplp', 'bon', 'ju', 'jus', 'pub', 'ros', 'ulz', 'ulzz', 'lz', 'lzz', 'prfl'],
  category: 'asupan',
  description: 'Gambar acak bertema (Pollinations AI) + avatar dari nama (DiceBear)',
  usage: 'bike | car | couplepp | boneka | justina | pubg | rosebp | ulzzangboy | ulzzanggirl | profilepic <nama>'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchImageBuffer(url) {
  // Pollinations free tier: 1 gambar per 45 detik per IP (HTTP 402 FREE_LIMIT).
  // Coba ulang sekali setelah 46 detik bila kena limit.
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await axios.get(url, {
      responseType: 'arraybuffer', timeout: 90000, maxContentLength: 20 * 1024 * 1024,
      headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    if (res.status === 402 && attempt === 0) { await sleep(46000); continue }
    if (res.status === 402) throw new Error('limit gratis Pollinations tercapai (1 gambar/45 detik per IP) — coba lagi sebentar lagi')
    if (res.status >= 400) throw new Error(`unduh gambar HTTP ${res.status}`)
    const type = String(res.headers?.['content-type'] || '')
    if (!type.startsWith('image/')) throw new Error('server mengembalikan bukan gambar')
    const buf = Buffer.from(res.data || [])
    if (buf.length < 1000) throw new Error('gambar terlalu kecil / tidak valid')
    return buf
  }
  throw new Error('gagal mengunduh gambar')
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bik': 'bikepic', 'bon': 'bonekapic', 'cpl': 'couplepp', 'cplp': 'couplepic', 'ju': 'justina', 'jus': 'justinapic', 'lz': 'ulzzanggirl', 'lzz': 'ulzzanggirlpic', 'prfl': 'profilepic', 'pub': 'pubgpic', 'ros': 'rosebppic', 'ulz': 'ulzzangboy', 'ulzz': 'ulzzangboypic' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const cmd = String(ctx.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    await react(m, '🕒')
    if (cmd === 'profilepic' || cmd === 'ppgen') {
      const name = String(ctx.text ?? '').trim() || m.pushName || 'Rara'
      const style = DICE_STYLES[Math.floor(Math.random() * DICE_STYLES.length)]
      const url = `https://api.dicebear.com/7.x/${style}/png?seed=${encodeURIComponent(name)}&size=512`
      const buf = await fetchImageBuffer(url)
      await sock.sendMessage(m.chat, { image: buf, caption: `🖼️ Profile Pic: ${name}\nStyle: ${style}` }, { quoted: m })
      await react(m, '🐣')
      return
    }
    const row = TABLE[cmd]
    if (!row) {
      await m.reply(`❌ Command tidak dikenal. Coba: ${p}bike, ${p}car, ${p}couplepp, ${p}profilepic <nama>`)
      return
    }
    const seed = Math.floor(Math.random() * 10000)
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(row.prompt)}?seed=${seed}&width=${row.w}&height=${row.h}&nologo=true`
    const buf = await fetchImageBuffer(url)
    await sock.sendMessage(m.chat, { image: buf, caption: `${row.label} ~\n_Gambar hasil generate AI (Pollinations)._` }, { quoted: m })
    await react(m, '🐣')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal ambil gambar: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "bik", "bon", "cpl", "cplp", "ju", "jus", "lz", "lzz", "prfl", "pub", "ros", "ulz", "ulzz"]
handler.help = ['bike', 'car', 'couplepp', 'profilepic <nama>']
handler.tags = ['asupan']

module.exports = handler