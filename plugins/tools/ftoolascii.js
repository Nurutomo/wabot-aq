// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolascii.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolascii.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolascii.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolasciitext.js — ubah teks ke kode ASCII/Unicode dan sebaliknya (.ftoolasciitext <enc/dec> <teks>).

const config = {
  name: 'ftoolasciitext',
  alias: ['ftoolasciitext', 'asciitext', 'kodeascii', 'textascii', 'fto', 'asci', 'kd', 'txts'],
  category: 'tools',
  description: 'Ubah teks ke kode ASCII/Unicode dan sebaliknya',
  usage: '.ftoolasciitext <enc/dec> <teks>'
}

function run(cmd, arg) {
  const m = arg.match(/^(enc|dec)\s*\|?\s*([\s\S]+)$/i)
  if (!m) return 'Contoh: .ftoolasciitext enc|<teks> atau .ftoolasciitext dec|<kode dipisah spasi/koma>'
  if (/^enc/i.test(m[1])) return [...m[2]].map((c) => c.codePointAt(0)).join(' ')
  const nums = m[2].split(/[\s,]+/).filter(Boolean).map(Number)
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 0x10FFFF)) return 'Kode tidak valid — pakai angka 0-1114111 dipisah spasi.'
  return String.fromCodePoint(...nums)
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
handler.help = ['ftoolasciitext <enc/dec> <teks>']
handler.tags = ['tools']

module.exports = handler