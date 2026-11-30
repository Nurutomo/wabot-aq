// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolurlcode.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolurlcode.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolurlcode.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolurlcode.js — encode/decode karakter khusus di URL. Alias urldecode/urlencode DIHAPUS (bentrok).

const config = {
  name: 'ftoolurlcode',
  alias: ['ftoolurlcode', 'urlcode', 'fte', 'urlc'],
  category: 'tools',
  description: 'Encode/decode karakter khusus di URL',
  usage: '.ftoolurlcode <enc/dec> <teks>'
}

function run(cmd, arg) {
  const m = arg.match(/^(enc|dec)\s*\|?\s*([\s\S]+)$/i)
  if (!m) return 'Contoh: .ftoolurlcode enc|<teks> atau .ftoolurlcode dec|<teks>'
  try { return /^enc/i.test(m[1]) ? encodeURIComponent(m[2]) : decodeURIComponent(m[2]) } catch { return 'Teks tidak bisa di-decode sebagai URL.' }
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
handler.help = ['ftoolurlcode <enc/dec> <teks>']
handler.tags = ['tools']

module.exports = handler