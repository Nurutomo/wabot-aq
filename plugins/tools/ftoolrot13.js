// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolrot13.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolrot13.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolrot13.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolrot13.js — enkripsi/dekripsi teks dengan sandi ROT13. Alias rot13 DIHAPUS (bentrok).

const config = {
  name: 'ftoolrot13',
  alias: ['ftoolrot13', 'sandirot13', 'ft3', 'sand'],
  category: 'tools',
  description: 'Enkripsi/dekripsi teks dengan sandi ROT13',
  usage: '.ftoolrot13 <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftoolrot13 <teks>'
  return arg.replace(/[A-Za-z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base)
  })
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
handler.help = ['ftoolrot13 <teks>']
handler.tags = ['tools']

module.exports = handler