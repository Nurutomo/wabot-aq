// Migrated from plugins-foreign/rara-rewrite/rara-gameB-codexitem.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-codexitem.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-codexitem.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/codexitemrpg.js — Detail efek tiap item (nilai generik, selaras dengan shop/itemuse rewrite).

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    return m.reply(`📚 *KODEX ITEM DETAIL*\n\n🧪 Ramuan: +50 HP\n🔑 Kunci: buka peti harta\n💀 Tulang: bahan alchemy\n🌿 Herbal: bahan crafting\n⚔️ Pedang: +15 ATK\n🛡️ Armor: +15 DEF\n🔶 Fragmen: material crafting\n💎 Gem: mata uang premium\n\nBeli item: ${p}shoprpg · pakai item: ${p}itemuse <item>`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'codexitem',
  alias: [, 'cdxt', 'cog'],
  category: 'rpg',
  description: 'codexitem — detail item RPG',
  usage: 'codexitem — detail item RPG',
  isOwner: false
}


handler.command = ["codexitem", "codexitemrpg", "cdxt", "cog"]
handler.help = ['codexitem — detail item RPG']
handler.tags = ['rpg']

module.exports = handler