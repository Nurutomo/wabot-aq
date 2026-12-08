// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-gameprice.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-gameprice.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-gameprice.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/gameprice.js): .gameprice — tampilkan
// 5 deal game Steam termurah/diskon terbesar dari CheapShark (storeID 1 =
// Steam) + thumbnail game pertama. Endpoint publik gratis, tanpa key.
// Catatan: CheapShark menolak User-Agent generik (400) — rewrite memakai
// UA deskriptif.
const axios = require('axios')

const UA = 'wabot-aq/1.0 (game deals tool)'
const API = 'https://www.cheapshark.com/api/1.0/deals?storeID=1&pageSize=5'

const config = {
  name: 'gameprice',
  alias: ['gmpr'],
  category: 'tools',
  description: 'Diskon game Steam terbaik (CheapShark)',
  usage: '.gameprice'
}

async function handler(m, ctx = {}) {
  try {
    const res = await axios.get(API, { timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (res.status !== 200 || !Array.isArray(res.data) || !res.data.length) throw new Error(`CheapShark HTTP ${res.status}`)
    const deals = res.data.slice(0, 5)
    const lines = ['🎮 *Diskon Game Steam Terbaik*', '']
    deals.forEach((g, i) => {
      const off = Math.round(parseFloat(g.savings || 0))
      lines.push(`${i + 1}. ${g.title}`)
      lines.push(`💰 $${g.salePrice} (was $${g.normalPrice})`)
      lines.push(`📉 ${off}% OFF | Rating: ${g.dealRating || '-'}/10`)
      if (i < deals.length - 1) lines.push('')
    })
    const text = lines.join('\n')
    const sock = ctx.sock || ctx.conn?.sock || ctx.conn
    const thumb = deals[0]?.thumb
    if (thumb && sock?.sendMessage) {
      try {
        const img = await axios.get(thumb, { responseType: 'arraybuffer', timeout: 10000, headers: { 'User-Agent': UA }, validateStatus: () => true })
        if (img.status === 200 && Buffer.from(img.data).length > 1000) {
          await sock.sendMessage(m.chat, { image: Buffer.from(img.data), caption: text }, { quoted: m })
          return
        }
      } catch { /* fallback ke teks */ }
    }
    await m.reply(text)
  } catch (e) {
    await m.reply(`🎮 *Game Price*\n\nGagal ambil data CheapShark: ${String(e?.message || e).slice(0, 150)}`)
  }
}

handler.command = ['gameprice', 'gmpr']
handler.help = ['gameprice']
handler.tags = ['tools']

module.exports = handler