// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolreverse.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolreverse.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolreverse.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooltextreverse.js — balik urutan karakter teks.

const config = {
  name: 'ftooltextreverse',
  alias: ['ftooltextreverse', 'balikteks', 'reversetext', 'textreverse', 'ftlt', 'bali', 'rvrs', 'txtr'],
  category: 'tools',
  description: 'Balik urutan karakter teks',
  usage: '.ftooltextreverse <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftooltextreverse <teks>'
  return [...arg].reverse().join('')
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
handler.help = ['ftooltextreverse <teks>']
handler.tags = ['tools']

module.exports = handler