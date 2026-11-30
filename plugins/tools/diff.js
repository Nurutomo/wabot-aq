// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-diff.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-diff.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-diff.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/diff.js): .diff <teks1> | <teks2> —
// bandingkan dua teks per baris (default) atau per kata (.diff word ...),
// tampilkan baris yang hanya ada di teks 1 (-), hanya di teks 2 (+),
// dan yang sama (=). Murni logika lokal (LCS), tanpa API, tanpa key.
function lcsTable(a, b) {
  const n = a.length
  const m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  return dp
}

function diffTokens(a, b) {
  const dp = lcsTable(a, b)
  const out = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push(['=', a[i]]); i++; j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(['-', a[i]]); i++ }
    else { out.push(['+', b[j]]); j++ }
  }
  while (i < a.length) { out.push(['-', a[i]]); i++ }
  while (j < b.length) { out.push(['+', b[j]]); j++ }
  return out
}

const config = {
  name: 'diff',
  alias: [],
  category: 'tools',
  description: 'Bandingkan dua teks (per baris / per kata)',
  usage: '.diff <teks1> | <teks2>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '')
  if (!raw.trim()) {
    return m.reply(`🔍 *Diff*\n\nBandingkan dua teks.\n\nContoh: ${p}diff Halo dunia | Hai dunia\nMode kata: ${p}diff word Apel merah | Apel hijau`)
  }
  let mode = 'line'
  let body = raw
  const first = raw.trim().split(/\s+/)[0].toLowerCase()
  if (first === 'word' || first === 'kata') { mode = 'word'; body = raw.trim().slice(first.length).trim() }
  const sep = body.indexOf('|')
  if (sep === -1) return m.reply(`❌ Pakai tanda | untuk memisahkan teks.\nContoh: ${p}diff Halo | Hai`)
  const textA = body.slice(0, sep).trim()
  const textB = body.slice(sep + 1).trim()
  if (!textA || !textB) return m.reply('❌ Kedua teks tidak boleh kosong.')
  const split = mode === 'word'
    ? (s) => s.split(/(\s+)/).filter((t) => t.length)
    : (s) => s.split('\n').map((l) => l.trim()).filter((l) => l.length)
  const a = split(textA)
  const b = split(textB)
  if (a.length > 200 || b.length > 200) return m.reply('❌ Teks terlalu panjang (maks 200 baris/kata per sisi).')
  const rows = diffTokens(a, b)
  const same = rows.filter(([t]) => t === '=').length
  const onlyA = rows.filter(([t]) => t === '-').length
  const onlyB = rows.filter(([t]) => t === '+').length
  const lines = [`🔍 *Diff Result (${mode === 'word' ? 'per kata' : 'per baris'})*`, '', `Sama: ${same} • Hanya teks 1: ${onlyA} • Hanya teks 2: ${onlyB}`, '']
  for (const [t, v] of rows.slice(0, 60)) {
    const mark = t === '=' ? '=' : t === '-' ? '-' : '+'
    lines.push(`${mark} ${v}`)
  }
  if (rows.length > 60) lines.push(`... (${rows.length - 60} baris lagi dipotong)`)
  await m.reply(lines.join('\n'))
}

handler.command = ['diff']
handler.help = ['diff <teks1> | <teks2>']
handler.tags = ['tools']

module.exports = handler