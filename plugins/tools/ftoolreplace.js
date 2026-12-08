// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolreplace.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolreplace.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolreplace.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolreplace.js — cari dan ganti semua kemunculan teks.

const config = {
  name: 'ftoolreplace',
  alias: ['ftoolreplace', 'findreplace', 'gantiteks', 'replace', 'ftlr', 'find', 'gntt', 'repl'],
  category: 'tools',
  description: 'Cari dan ganti semua kemunculan teks',
  usage: '.ftoolreplace <dari>|<ke>|<teks>'
}

function run(cmd, arg) {
  const parts = arg.split('|')
  if (parts.length < 3) return 'Contoh: .ftoolreplace <dari>|<ke>|<teks>\nContoh: .ftoolreplace kucing|anjing|saya suka kucing'
  const from = parts[0]; const to = parts[1]; const text = parts.slice(2).join('|')
  if (!from) return 'Teks yang dicari tidak boleh kosong.'
  const count = text.split(from).length - 1
  return `Diganti ${count} kemunculan.\n\n${text.split(from).join(to)}`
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
handler.help = ['ftoolreplace <dari>|<ke>|<teks>']
handler.tags = ['tools']

module.exports = handler