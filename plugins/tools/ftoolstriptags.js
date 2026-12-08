// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolstriptags.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolstriptags.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolstriptags.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolstriptags.js — buang tag HTML dari teks.

const config = {
  name: 'ftoolstriptags',
  alias: ['ftoolstriptags', 'htmlketeks', 'htmlstrip', 'striptags', 'fgs', 'hks', 'htp', 'strp'],
  category: 'tools',
  description: 'Buang tag HTML dari teks, sisa teks bersih',
  usage: '.ftoolstriptags <teks html>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftoolstriptags <p>halo <b>dunia</b></p>'
  return arg.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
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
handler.help = ['ftoolstriptags <teks html>']
handler.tags = ['tools']

module.exports = handler