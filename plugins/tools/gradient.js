// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-gradient.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-gradient.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-gradient.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/gradient.js): .gradient <warna1> <warna2> —
// hasilkan baris CSS linear-gradient 135deg. Tanpa argumen: dua warna acak.
// Tanpa API, tanpa key.
const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

function randomHex() {
  return '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')
}

const config = {
  name: 'gradient',
  alias: ['gra'],
  category: 'tools',
  description: 'Generate CSS linear-gradient dari 2 warna',
  usage: '.gradient <warna1> <warna2>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const parts = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)
  let c1 = parts[0] || ''
  let c2 = parts[1] || ''
  if (!c1 || !HEX_RE.test(c1)) {
    if (c1) return m.reply(`❌ Format warna harus hex, contoh: ${p}gradient #ff0000 #0000ff`)
    c1 = randomHex()
    c2 = randomHex()
  }
  if (!c2) c2 = c1
  if (!HEX_RE.test(c2)) return m.reply(`❌ Warna kedua tidak valid: ${c2}\nContoh: ${p}gradient #ff0000 #0000ff`)
  const css = `background: linear-gradient(135deg, ${c1}, ${c2});`
  await m.reply(`🎨 *Gradient CSS*\n\nWarna 1: *${c1}*\nWarna 2: *${c2}*\nCSS: \`${css}\`\n\nCoba lain: ${p}gradient #ff0000 #0000ff`)
}

handler.command = ['gradient', 'gra']
handler.help = ['gradient <warna1> <warna2>']
handler.tags = ['tools']

module.exports = handler