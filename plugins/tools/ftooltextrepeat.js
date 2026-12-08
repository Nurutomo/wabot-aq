// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooltextrepeat.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooltextrepeat.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooltextrepeat.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooltextrepeat.js — ulangi teks sebanyak N kali.

const config = {
  name: 'ftooltextrepeat',
  alias: ['ftooltextrepeat', 'repeattext', 'textrepeat', 'ulangteks', 'ftot', 'repe', 'lng'],
  category: 'tools',
  description: 'Ulangi teks sebanyak N kali',
  usage: '.ftooltextrepeat <jumlah>|<teks>'
}

function run(cmd, arg) {
  const m = arg.match(/^(\d+)\s*\|\s*([\s\S]+)$/)
  if (!m) return 'Contoh: .ftooltextrepeat <jumlah>|<teks>\nContoh: .ftooltextrepeat 3|halo '
  const n = Math.min(100, Math.max(1, parseInt(m[1], 10)))
  const out = m[2].repeat(n)
  return out.slice(0, 3500) + (out.length > 3500 ? '\n…(dipotong, maks 3500 karakter)' : '')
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
handler.help = ['ftooltextrepeat <jumlah>|<teks>']
handler.tags = ['tools']

module.exports = handler