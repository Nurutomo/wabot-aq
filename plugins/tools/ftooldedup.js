// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooldedup.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooldedup.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooldedup.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooldeduplines.js — hapus baris yang duplikat dari teks.

const config = {
  name: 'ftooldeduplines',
  alias: ['ftooldeduplines', 'deduplines', 'hapusduplikat', 'uniquelines', 'ftld', 'ded', 'hpsd', 'uniq'],
  category: 'tools',
  description: 'Hapus baris yang duplikat dari teks',
  usage: '.ftooldeduplines <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftooldeduplines <teks beberapa baris>'
  const lines = arg.split('\n')
  const seen = new Set(); const out = []
  for (const l of lines) { if (!seen.has(l)) { seen.add(l); out.push(l) } }
  return `Baris awal: ${lines.length} → unik: ${out.length} (dihapus ${lines.length - out.length})\n\n${out.join('\n')}`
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
handler.help = ['ftooldeduplines <teks>']
handler.tags = ['tools']

module.exports = handler