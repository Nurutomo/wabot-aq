// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooldurasi.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooldurasi.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooldurasi.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooldurasi.js — hitung selisih dua tanggal. Alias datediff DIHAPUS (bentrok).

const config = {
  name: 'ftooldurasi',
  alias: ['ftooldurasi', 'durasi', 'selisihtanggal', 'fti', 'slsh'],
  category: 'tools',
  description: 'Hitung selisih dua tanggal',
  usage: '.ftooldurasi <tgl1>|<tgl2>'
}

function run(cmd, arg) {
  const parts = arg.split('|').map((s) => s.trim())
  if (parts.length !== 2) return 'Contoh: .ftooldurasi 2026-01-01|2026-11-29\nFormat tanggal: YYYY-MM-DD (boleh juga DD-MM-YYYY).'
  const parse = (s) => {
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (m) return new Date(+m[1], +m[2] - 1, +m[3])
    m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/)
    if (m) return new Date(+m[3], +m[2] - 1, +m[1])
    return new Date(s)
  }
  const a = parse(parts[0]); const b = parse(parts[1])
  if (Number.isNaN(a) || Number.isNaN(b)) return 'Tanggal tidak valid. Contoh: .ftooldurasi 2026-01-01|2026-11-29'
  const ms = Math.abs(b - a)
  const hari = Math.floor(ms / 86400000)
  const jam = Math.floor(ms / 3600000) % 24
  const menit = Math.floor(ms / 60000) % 60
  const tahun = Math.floor(hari / 365); const sisa = hari % 365
  const bulan = Math.floor(sisa / 30); const h = sisa % 30
  return `Dari ${parts[0]} ke ${parts[1]}:\n${tahun} tahun, ${bulan} bulan, ${h} hari\nTotal: ${hari} hari (${jam} jam ${menit} menit)\nTotal jam: ${Math.floor(ms / 3600000)} · Total menit: ${Math.floor(ms / 60000)}`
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
handler.help = ['ftooldurasi <tgl1>|<tgl2>']
handler.tags = ['tools']

module.exports = handler