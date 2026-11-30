// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-cron.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-cron.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-cron.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/cron.js): .cron <ekspresi> — jelaskan
// ekspresi cron 5 kolom (menit jam tanggal bulan hari) dalam bahasa
// Indonesia; .cron build <frasa> — susun ekspresi dari frasa sederhana
// ("every 5 minutes", "daily at 9", "every monday 8:30", "hourly").
// Murni logika lokal, tanpa API, tanpa key.
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function describeField(value, unit, min, max, names) {
  if (value === '*') return `setiap ${unit}`
  if (value.startsWith('*/')) return `setiap ${value.slice(2)} ${unit}`
  const parts = value.split(',')
  const out = []
  for (const part of parts) {
    if (part.includes('-')) {
      const [a, b] = part.split('-').map(Number)
      if (names && names[a] !== undefined && names[b] !== undefined) out.push(`${names[a]} sampai ${names[b]}`)
      else out.push(`${unit} ${a} sampai ${b}`)
    } else if (part.includes('/')) {
      const [base, step] = part.split('/')
      out.push(`${unit} ${base === '*' ? 'setiap' : `mulai ${base}`} tiap ${step}`)
    } else {
      const n = Number(part)
      if (Number.isNaN(n)) out.push(part)
      else if (names && names[n] !== undefined) out.push(names[n])
      else out.push(String(n))
    }
  }
  return out.join(', ')
}

function explain(expr) {
  const f = expr.trim().split(/\s+/)
  if (f.length !== 5) return { error: `Ekspresi cron harus 5 kolom (menit jam tanggal bulan hari).\nContoh: 30 9 * * 1-5` }
  const [min, hour, dom, mon, dow] = f
  const fieldRe = /^(\*|\*\/\d+|\d+(-\d+)?(\/\d+)?)(,(\*|\*\/\d+|\d+(-\d+)?(\/\d+)?))*$/
  for (const x of f) if (!fieldRe.test(x)) return { error: `Kolom tidak valid: "${x}"\nContoh: 30 9 * * 1-5` }
  const lines = [
    `⏰ *Cron: ${expr.trim()}*`, '',
    `Menit: ${describeField(min, 'menit', 0, 59)}`,
    `Jam: ${describeField(hour, 'jam', 0, 23)}`,
    `Tanggal: ${describeField(dom, 'tanggal', 1, 31)}`,
    `Bulan: ${describeField(mon, 'bulan', 1, 12, [null, ...MONTHS])}`,
    `Hari: ${describeField(dow, 'hari', 0, 6, [...DAYS, DAYS[0]])}`,
    '',
    'Kolom: menit jam tanggal bulan hari (0-6 hari = Minggu-Sabtu)'
  ]
  return { lines }
}

function build(phrase) {
  const s = phrase.toLowerCase().trim()
  let m
  if (/^(hourly|setiap jam)$/.test(s)) return '0 * * * *'
  if (/^daily/.test(s) || /^setiap hari/.test(s)) {
    m = s.match(/(\d{1,2})[:.](\d{2})/) || s.match(/jam (\d{1,2})/)
    const h = m ? Number(m[1]) : 9
    const mi = m && m[2] !== undefined ? Number(m[2]) : 0
    return `${mi} ${h} * * *`
  }
  if ((m = s.match(/every (\d+) minutes?|tiap (\d+) menit/))) return `*/${m[1] || m[2]} * * * *`
  if ((m = s.match(/every (\d+) hours?|tiap (\d+) jam/))) return `0 */${m[1] || m[2]} * * *`
  if ((m = s.match(/every (monday|tuesday|wednesday|thursday|friday|saturday|sunday|senin|selasa|rabu|kamis|jumat|sabtu|minggu)(?: at)? (\d{1,2})[:.](\d{2})?/))) {
    const dayMap = { monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, sabtu: 6, minggu: 0 }
    return `${m[3] ? Number(m[3]) : 0} ${Number(m[2])} * * ${dayMap[m[1]]}`
  }
  if ((m = s.match(/every month|tiap bulan/))) return '0 9 1 * *'
  return null
}

const config = {
  name: 'cron',
  alias: [],
  category: 'tools',
  description: 'Jelaskan / susun ekspresi cron',
  usage: '.cron <ekspresi> | .cron build <frasa>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  if (!raw) {
    return m.reply(`⏰ *Cron*\n\nJelaskan: ${p}cron 30 9 * * 1-5\nSusun: ${p}cron build every 5 minutes\nSusun: ${p}cron build daily at 9\nSusun: ${p}cron build every monday 8:30\nSusun: ${p}cron build hourly`)
  }
  const first = raw.split(/\s+/)[0].toLowerCase()
  if (first === 'build' || first === 'buat') {
    const phrase = raw.slice(first.length).trim()
    if (!phrase) return m.reply(`⏰ Masukkan frasa build.\nContoh: ${p}cron build every 5 minutes`)
    const expr = build(phrase)
    if (!expr) {
      return m.reply(`⏰ *Cron Build*\n\nPola tidak dikenal: "${phrase}"\n\nPola tersedia:\n• every N minutes\n• every N hours\n• hourly\n• daily at H / daily at H:MM\n• every monday 8:30 (nama hari Inggris/Indonesia)\n• every month`)
    }
    const ex = explain(expr)
    return m.reply(`⏰ *Cron Build*\n\nFrasa: ${phrase}\nEkspresi: \`${expr}\`\n\n${ex.lines.slice(2).join('\n')}`)
  }
  const ex = explain(raw)
  if (ex.error) return m.reply(`⏰ *Cron*\n\n${ex.error}`)
  await m.reply(ex.lines.join('\n'))
}

handler.command = ['cron']
handler.help = ['cron <ekspresi>']
handler.tags = ['tools']

module.exports = handler