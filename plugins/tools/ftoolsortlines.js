// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolsortlines.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolsortlines.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolsortlines.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolsortlines.js — urutkan baris teks A-Z, Z-A, atau acak.

const config = {
  name: 'ftoolsortlines',
  alias: ['ftoolsortlines', 'sortlines', 'sorttext', 'urutbaris', 'fes', 'sor', 'sort', 'uru'],
  category: 'tools',
  description: 'Urutkan baris teks A-Z, Z-A, atau acak',
  usage: '.ftoolsortlines <az|za|acak> <teks>'
}

function run(cmd, arg) {
  const m = arg.match(/^(az|za|acak)\s+([\s\S]+)$/i)
  if (!m) return 'Contoh: .ftoolsortlines <az|za|acak> <teks beberapa baris>'
  const lines = m[2].split('\n')
  const mode = m[1].toLowerCase()
  if (mode === 'az') lines.sort((a, b) => a.localeCompare(b, 'id'))
  else if (mode === 'za') lines.sort((a, b) => b.localeCompare(a, 'id'))
  else for (let i = lines.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lines[i], lines[j]] = [lines[j], lines[i]] }
  return lines.join('\n')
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
handler.help = ['ftoolsortlines <az|za|acak> <teks>']
handler.tags = ['tools']

module.exports = handler