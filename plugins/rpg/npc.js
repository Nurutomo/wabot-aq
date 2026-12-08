// Migrated from plugins-foreign/rara-rewrite/rara-gameB-npc.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-npc.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-npc.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/npcrpg.js — Dialog 4 NPC, kalimat ditulis ulang. Alias npc di-drop (bentrok). Penjaga tidak lagi mengarah ke .bankrpg (klaster bank DROP).

const NPCS = {
  penjaga: '⚔️ Penjaga: Dunia ini berbahaya... simpan goldmu baik-baik, dan jangan lupa istirahat kalau HP menipis!',
  penjual: '🛒 Penjual: Aku punya ramuan langka, coba .shoprpg!',
  tetua: '👴 Tetua: Hanya yang berani yang bisa menaklukkan .finaltrialrpg.',
  pandai: '🧙 Pandai Besi: Bawa materialmu — pedang yang bagus ditempa, bukan dibeli jadi!'
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  try {
    if (!text || !NPCS[text]) return m.reply(`NPC tersedia: ${Object.keys(NPCS).join(', ')}\nContoh: ${p}npcrpg penjaga`)
    return m.reply(NPCS[text])
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'npcrpg',
  alias: [],
  category: 'rpg',
  description: 'npcrpg <nama> — bicara dengan NPC',
  usage: 'npcrpg <nama> — bicara dengan NPC',
  isOwner: false
}


handler.command = ["npcrpg"]
handler.help = ['npcrpg <nama> — bicara dengan NPC']
handler.tags = ['rpg']

module.exports = handler