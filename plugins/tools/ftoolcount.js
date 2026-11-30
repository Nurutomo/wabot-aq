// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolcount.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolcount.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolcount.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooltextcount.js — hitung kata, karakter, kalimat, paragraf + waktu baca.

const config = {
  name: 'ftooltextcount',
  alias: ['ftooltextcount', 'counttext', 'hitungteks', 'textcount', 'ftl', 'coun', 'his'],
  category: 'tools',
  description: 'Hitung kata, karakter, kalimat, paragraf + waktu baca',
  usage: '.ftooltextcount <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftooltextcount <teks>'
  const words = arg.trim().split(/\s+/).filter(Boolean)
  const sentences = arg.split(/[.!?]+/).filter((s) => s.trim()).length
  const paras = arg.split(/\n\s*\n/).filter((s) => s.trim()).length
  return [`Karakter: ${arg.length}`, `Karakter (tanpa spasi): ${arg.replace(/\s/g, '').length}`, `Kata: ${words.length}`, `Kalimat: ${sentences}`, `Paragraf: ${paras}`, `Waktu baca: ~${Math.max(1, Math.ceil(words.length / 200))} menit`].join('\n')
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    await m.reply(run(command, arg))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}


handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['ftooltextcount <teks>']
handler.tags = ['tools']

module.exports = handler