// Migrated from plugins-foreign/rara-rewrite/rara-otherA-konversi.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-konversi.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-konversi.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/gradeconversion.js): konversi nilai angka
// 0-100 ke huruf + IPK + predikat, plus tabel 8-tier dan 4-tier (sistem umum kampus
// Indonesia — data faktual). Tabel dan format jawaban ditulis ulang dari nol.
const TABLE_8 = [
  { min: 80, max: 100, letter: 'A', gpa: 4.0, pred: 'Sangat Baik' },
  { min: 73, max: 79, letter: 'AB', gpa: 3.5, pred: 'Baik Sekali' },
  { min: 66, max: 72, letter: 'B', gpa: 3.0, pred: 'Baik' },
  { min: 60, max: 65, letter: 'BC', gpa: 2.5, pred: 'Cukup Baik' },
  { min: 50, max: 59, letter: 'C', gpa: 2.0, pred: 'Cukup' },
  { min: 40, max: 49, letter: 'CD', gpa: 1.5, pred: 'Kurang' },
  { min: 30, max: 39, letter: 'D', gpa: 1.0, pred: 'Kurang Sekali' },
  { min: 0, max: 29, letter: 'E', gpa: 0.0, pred: 'Gagal' }
]
const TABLE_4 = [
  { min: 76, max: 100, letter: 'A', gpa: 4.0, pred: 'Sangat Baik' },
  { min: 66, max: 75, letter: 'B', gpa: 3.0, pred: 'Baik' },
  { min: 56, max: 65, letter: 'C', gpa: 2.0, pred: 'Cukup' },
  { min: 41, max: 55, letter: 'D', gpa: 1.0, pred: 'Kurang' },
  { min: 0, max: 40, letter: 'E', gpa: 0.0, pred: 'Gagal' }
]
const COMMANDS = ['konversinilai', 'konversi']

const config = {
  name: 'konversinilai',
  alias: ['konversi', 'konv', 'kn'],
  category: 'education',
  description: 'Konversi nilai angka ke huruf + IPK + predikat',
  usage: 'konversi <nilai 0-100> | konversi tabel | konversi 4tier'
}

function findGrade(score, table) {
  for (const g of table) if (score >= g.min && score <= g.max) return g
  return table[table.length - 1]
}
function tableText(title, table, note) {
  const lines = [`📊 *${title}*`, '']
  for (const g of table) lines.push(`${g.min}-${g.max}  →  ${g.letter}  (IPK ${g.gpa}) — ${g.pred}`)
  lines.push('', note)
  return lines.join('\n')
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const input = String(ctx.text ?? '').trim().split(/\s+/)[0] || ''
  if (!input || input === 'help' || input === 'menu') {
    await m.reply(
      `📊 *KONVERSI NILAI*\n\n` +
      `Perintah:\n` +
      `1. \`${p}konversi <angka>\` — konversi nilai ke huruf + IPK\n` +
      `2. \`${p}konversi tabel\` — tabel lengkap 8-tier\n` +
      `3. \`${p}konversi 4tier\` — tabel 4-tier (A/B/C/D/E)\n\n` +
      `Contoh:\n\`${p}konversi 85\`\n\`${p}konversi 72\``
    )
    return
  }
  const low = input.toLowerCase()
  if (low === 'tabel' || low === 'table' || low === 'full') {
    await m.reply(tableText('TABEL KONVERSI NILAI (8-TIER)', TABLE_8, '_Sistem 8-tier (A, AB, B, BC, C, CD, D, E)_'))
    return
  }
  if (low === '4tier' || low === 'simple') {
    await m.reply(tableText('TABEL KONVERSI NILAI (4-TIER)', TABLE_4, '_Sistem 4-tier (A, B, C, D, E) — beberapa kampus_'))
    return
  }
  const score = parseFloat(input.replace(',', '.'))
  if (Number.isNaN(score)) {
    await m.reply(`❌ Input tidak valid. Masukkan angka 0-100, atau ketik ${p}konversi tabel`)
    return
  }
  if (score < 0 || score > 100) {
    await m.reply('❌ Nilai harus 0-100!')
    return
  }
  const g8 = findGrade(score, TABLE_8)
  const g4 = findGrade(score, TABLE_4)
  await m.reply(
    `📊 *HASIL KONVERSI — ${score}*\n\n` +
    `▪ 8-tier: *${g8.letter}* — IPK ${g8.gpa} (${g8.pred})\n` +
    `▪ 4-tier: *${g4.letter}* — IPK ${g4.gpa} (${g4.pred})\n\n` +
    `_Skala umum kampus Indonesia; tiap kampus bisa berbeda._`
  )
}

handler.command = [...COMMANDS, "kn", "konv"]
handler.help = ['konversi <nilai 0-100>']
handler.tags = ['education']

module.exports = handler