// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolnumberwords.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolnumberwords.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolnumberwords.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolnumberwords.js — angka jadi terbilang Bahasa Indonesia. Alias terbilang DIHAPUS (bentrok).

const config = {
  name: 'ftoolnumberwords',
  alias: ['ftoolnumberwords', 'kataangka', 'numberwords', 'fts', 'ktng', 'num'],
  category: 'tools',
  description: 'Angka jadi terbilang Bahasa Indonesia',
  usage: '.ftoolnumberwords <angka>'
}

const SAT = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
function under1000(n) {
  if (n < 12) return SAT[n]
  if (n < 20) return SAT[n - 10] + ' belas'
  if (n < 100) return SAT[Math.floor(n / 10)] + ' puluh' + (n % 10 ? ' ' + SAT[n % 10] : '')
  if (n < 200) return 'seratus' + (n % 100 ? ' ' + under1000(n % 100) : '')
  return SAT[Math.floor(n / 100)] + ' ratus' + (n % 100 ? ' ' + under1000(n % 100) : '')
}
function terbilang(n) {
  if (n === 0) return 'nol'
  if (n < 0) return 'minus ' + terbilang(-n)
  const units = ['', 'ribu', 'juta', 'miliar', 'triliun']
  const parts = []
  let i = 0
  while (n > 0) { const chunk = n % 1000; if (chunk) parts.unshift((chunk === 1 && i === 1 ? 'se' : under1000(chunk) + ' ') + units[i]); n = Math.floor(n / 1000); i++ }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}
function run(cmd, arg) {
  const raw = String(arg || '').trim().replace(/[^0-9-]/g, '')
  if (!raw || !/^-?\d+$/.test(raw)) return 'Contoh: .ftoolnumberwords <angka>\nContoh: .ftoolnumberwords 12345'
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || Math.abs(n) > 999999999999999) return 'Angka terlalu besar (maks 15 digit).'
  return `${raw} = ${terbilang(n)}`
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
handler.help = ['ftoolnumberwords <angka>']
handler.tags = ['tools']

module.exports = handler