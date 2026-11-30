// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolslugify.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolslugify.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolslugify.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolslugify.js — ubah teks jadi slug URL.

const config = {
  name: 'ftoolslugify',
  alias: ['ftoolslugify', 'slug', 'slugify', 'slugteks', 'ftls', 'slu', 'slg'],
  category: 'tools',
  description: 'Ubah teks jadi slug URL yang rapi',
  usage: '.ftoolslugify <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftoolslugify <teks>'
  const slug = arg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug || '(kosong — tidak ada karakter yang bisa dijadikan slug)'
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
handler.help = ['ftoolslugify <teks>']
handler.tags = ['tools']

module.exports = handler