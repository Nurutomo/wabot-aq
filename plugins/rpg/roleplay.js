// Migrated from plugins-foreign/rara-rewrite/rara-gameB-roleplay.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-roleplay.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-roleplay.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/roleplayrpg.js — Format aksi roleplay dari teks bebas pengguna.

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    if (!text) return m.reply(`Ketik teks RP-mu.\nContoh: ${p}roleplayrpg aku memeluk naga yang terluka...`)
    return m.reply(`🎭 *${m.pushName || 'Petualang'} beraksi:*\n_${text}_`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'roleplay',
  alias: [, 'rol', 'rl'],
  category: 'rpg',
  description: 'roleplay <teks> — aksi roleplay',
  usage: 'roleplay <teks> — aksi roleplay',
  isOwner: false
}


handler.command = ["roleplay", "roleplayrpg", "rp", "rl", "rol"]
handler.help = ['roleplay <teks> — aksi roleplay']
handler.tags = ['rpg']

module.exports = handler