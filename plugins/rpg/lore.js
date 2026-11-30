// Migrated from plugins-foreign/rara-rewrite/rara-gameB-lore.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-lore.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-lore.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/lorerpg.js — Lore dunia (kisah 4 elemen), ditulis ulang dengan kata-kata sendiri.

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    return m.reply(`📖 *LORE DUNIA RPG*\n\nDi zaman kuno, empat elemen — Api, Air, Tanah, dan Angin — bertarung memperebutkan dunia. Perang saudara antar elemen menghancurkan benua menjadi kepingan.\n\nSebagai petarung muda, tugasmu adalah menyatukan kembali elemen-elemen yang terpecah dan mengembalikan keseimbangan dunia.\n\nGunakan ${p}questmap untuk melihat peta quest, dan ${p}travelrpg untuk menjelajah.`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'lore',
  alias: [, 'lor'],
  category: 'rpg',
  description: 'lore — cerita latar dunia RPG',
  usage: 'lore — cerita latar dunia RPG',
  isOwner: false
}


handler.command = ["lore", "lorerpg", "lor"]
handler.help = ['lore — cerita latar dunia RPG']
handler.tags = ['rpg']

module.exports = handler