// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooluuid.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooluuid.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooluuid.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooluuid.js — generate UUID v4 acak. Alias uuid DIHAPUS (bentrok).

const crypto = require('node:crypto')

const config = {
  name: 'ftooluuid',
  alias: ['ftooluuid', 'guid', 'uuidgen', 'ftd', 'uu'],
  category: 'tools',
  description: 'Generate UUID v4 acak',
  usage: '.ftooluuid [jumlah]'
}

function run(cmd, arg) {
  const n = Math.min(10, Math.max(1, parseInt(arg, 10) || 1))
  const out = []
  for (let i = 0; i < n; i++) {
    const b = new Uint8Array(16)
    crypto.getRandomValues(b)
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
    out.push(`${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`)
  }
  return out.join('\n')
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
handler.help = ['ftooluuid [jumlah]']
handler.tags = ['tools']

module.exports = handler