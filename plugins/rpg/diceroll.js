// Migrated from plugins-foreign/rara-rewrite/rara-gameB-diceroll.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-diceroll.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-diceroll.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/game/diceroll.js — Dadu acak 1-6. DEVIASI: referensi mengirim stiker dari telegra.ph — host itu 404 (dicek 2026-11-29 dari VPS), jadi diganti teks + emoji dadu.

const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']
async function handler(m, ctx = {}) {
  try {
    const roll = Math.floor(Math.random() * 6) + 1
    return m.reply(`🎲 *DADU!*\n\n${FACES[roll - 1]}  Kamu mendapat angka *${roll}*!`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'diceroll',
  alias: [, 'dcr'],
  category: 'rpg',
  description: 'diceroll — kocok dadu',
  usage: 'diceroll — kocok dadu',
  isOwner: false
}


handler.command = ["diceroll", "dcr"]
handler.help = ['diceroll — kocok dadu']
handler.tags = ['rpg']

module.exports = handler