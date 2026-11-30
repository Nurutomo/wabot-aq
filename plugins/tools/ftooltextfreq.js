// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooltextfreq.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooltextfreq.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooltextfreq.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooltextfreq.js — hitung frekuensi kata terbanyak.

const config = {
  name: 'ftooltextfreq',
  alias: ['ftooltextfreq', 'frekuensikata', 'textfreq', 'wordfreq', 'ftq', 'frek', 'txtf', 'wrdf'],
  category: 'tools',
  description: 'Hitung frekuensi kata terbanyak dalam teks',
  usage: '.ftooltextfreq <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftooltextfreq <teks>'
  const freq = new Map()
  for (const w of arg.toLowerCase().match(/[a-z0-9']+/g) || []) freq.set(w, (freq.get(w) || 0) + 1)
  if (!freq.size) return 'Tidak ada kata yang bisa dihitung.'
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)
  return `Total kata: ${[...freq.values()].reduce((a, b) => a + b, 0)} · Kata unik: ${freq.size}\n\n` + top.map(([w, n], i) => `${i + 1}. ${w} — ${n}x`).join('\n')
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
handler.help = ['ftooltextfreq <teks>']
handler.tags = ['tools']

module.exports = handler