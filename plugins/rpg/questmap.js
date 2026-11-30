// Migrated from plugins-foreign/rara-rewrite/rara-gameB-questmap.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-questmap.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-questmap.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/questmaprpg.js — Daftar 5 quest dunia (data lokasi/quest generik).

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    return m.reply(`🗺️ *PETA QUEST DUNIA RPG*\n\n1. 🌲 Hutan Gelap — Kalahkan 3 serigala\n2. 🏰 Kastil Retak — Temukan Pedang Warisan\n3. 🌋 Gunung Lava — Bertahan dari Boss Api\n4. 🏯 Kuil Kuno — Pecahkan teka-teki\n5. 🌊 Laut Dalam — Buktikan keberanian\n\nGunakan ${p}patrol untuk berpatroli, ${p}huntwild untuk berburu, dan ${p}dailyquest untuk misi harian.`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'questmap',
  alias: [, 'qs', 'qst'],
  category: 'rpg',
  description: 'questmap — peta quest dunia RPG',
  usage: 'questmap — peta quest dunia RPG',
  isOwner: false
}


handler.command = ["questmap", "questmaprpg", "qs", "qst"]
handler.help = ['questmap — peta quest dunia RPG']
handler.tags = ['rpg']

module.exports = handler