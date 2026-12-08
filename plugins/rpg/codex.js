// Migrated from plugins-foreign/rara-rewrite/rara-gameB-codex.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-codex.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-codex.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/codexrpg.js — Kodex ringkas peran tiap jenis item (pengetahuan generik game).

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    return m.reply(`📜 *KODEX ITEM RPG*\n\n🗡️ pedang → +ATK\n🛡️ armor → +DEF\n🧪 ramuan → pulih HP\n💀 tulang + kulit → bahan ramuan\n🔑 kunci → buka peti\n🔶 fragmen → material crafting\n💎 gem → mata uang premium\n\nLihat detail tiap item: ${p}codexitem`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'codex',
  alias: [, 'cdx'],
  category: 'rpg',
  description: 'codex — kodex item RPG',
  usage: 'codex — kodex item RPG',
  isOwner: false
}


handler.command = ["codex", "codexrpg", "cdx"]
handler.help = ['codex — kodex item RPG']
handler.tags = ['rpg']

module.exports = handler