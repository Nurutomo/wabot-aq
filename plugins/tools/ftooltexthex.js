// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooltexthex.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooltexthex.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooltexthex.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooltexthex.js — ubah teks ke heksadesimal dan sebaliknya. Alias hex DIHAPUS (bentrok).

const config = {
  name: 'ftooltexthex',
  alias: ['ftooltexthex', 'texthex', 'texttohex', 'ftx', 'txth', 'texx'],
  category: 'tools',
  description: 'Ubah teks ke heksadesimal dan sebaliknya',
  usage: '.ftooltexthex <enc/dec> <teks>'
}

function run(cmd, arg) {
  const m = arg.match(/^(enc|dec)\s*\|?\s*([\s\S]+)$/i)
  if (!m) return 'Contoh: .ftooltexthex enc|<teks> atau .ftooltexthex dec|<hex>'
  if (/^enc/i.test(m[1])) return Buffer.from(m[2], 'utf8').toString('hex')
  const h = m[2].replace(/\s+/g, '')
  if (!/^[0-9a-fA-F]*$/.test(h) || h.length % 2) return 'Hex tidak valid (harus digit hex berjumlah genap).'
  return Buffer.from(h, 'hex').toString('utf8')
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
handler.help = ['ftooltexthex <enc/dec> <teks>']
handler.tags = ['tools']

module.exports = handler