// MERGE 2026-11-30 (aturan gabung-duplikat): fancy-text yang sama dari
//   plugins/tools/styletext.js (lokal, scraping web via jsdom+node-fetch)
//   + plugins-foreign/rara-rewrite/rara-toolsA-styletext.js (tabel Unicode offline).
//   Dipertahankan implementasi rara (offline, tanpa dependensi eksternal) + perintah
//   lokal 'style' + fallback teks quoted dari lokal. Backup lokal asli:
//   plugins/tools/styletext.js.bak.20261130-rara-merge
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-styletext.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/styletext.js): mengubah teks biasa menjadi
// berbagai variasi font unik/fancy (Unicode). Implementasi ini ditulis dari nol
// dengan tabel pemetaan Unicode sendiri. Alias 'fancy' DIHAPUS (bentrok dengan
// plugin yang sudah termuat).
const MAPS = {
  bold: ['𝐚', '𝐛', '𝐜', '𝐝', '𝐞', '𝐟', '𝐠', '𝐡', '𝐢', '𝐣', '𝐤', '𝐥', '𝐦', '𝐧', '𝐨', '𝐩', '𝐪', '𝐫', '𝐬', '𝐭', '𝐮', '𝐯', '𝐰', '𝐱', '𝐲', '𝐳'],
  italic: ['𝑎', '𝑏', '𝑐', '𝑑', '𝑒', '𝑓', '𝑔', 'ℎ', '𝑖', '𝑗', '𝑘', '𝑙', '𝑚', '𝑛', '𝑜', '𝑝', '𝑞', '𝑟', '𝑠', '𝑡', '𝑢', '𝑣', '𝑤', '𝑥', '𝑦', '𝑧'],
  mono: ['𝚊', '𝚋', '𝚌', '𝚍', '𝚎', '𝚏', '𝚐', '𝚑', '𝚒', '𝚓', '𝚔', '𝚕', '𝚖', '𝚗', '𝚘', '𝚙', '𝚚', '𝚛', '𝚜', '𝚝', '𝚞', '𝚟', '𝚠', '𝚡', '𝚢', '𝚣'],
  script: ['𝒶', '𝒷', '𝒸', '𝒹', '𝑒', '𝒻', '𝑔', '𝒽', '𝒾', '𝒿', '𝓀', '𝓁', '𝓂', '𝓃', '𝑜', '𝓅', '𝓆', '𝓇', '𝓈', '𝓉', '𝓊', '𝓋', '𝓌', '𝓍', '𝓎', '𝓏'],
  double: ['𝕒', '𝕓', '𝕔', '𝕕', '𝕖', '𝕗', '𝕘', '𝕙', '𝕚', '𝕛', '𝕜', '𝕝', '𝕞', '𝕟', '𝕠', '𝕡', '𝕢', '𝕣', '𝕤', '𝕥', '𝕦', '𝕧', '𝕨', '𝕩', '𝕪', '𝕫'],
  circled: ['ⓐ', 'ⓑ', 'ⓒ', 'ⓓ', 'ⓔ', 'ⓕ', 'ⓖ', 'ⓗ', 'ⓘ', 'ⓙ', 'ⓚ', 'ⓛ', 'ⓜ', 'ⓝ', 'ⓞ', 'ⓟ', 'ⓠ', 'ⓡ', 'ⓢ', 'ⓣ', 'ⓤ', 'ⓥ', 'ⓦ', 'ⓧ', 'ⓨ', 'ⓩ'],
  squared: ['🄰', '🄱', '🄲', '🄳', '🄴', '🄵', '🄶', '🄷', '🄸', '🄹', '🄺', '🄻', '🄼', '🄽', '🄾', '🄿', '🅀', '🅁', '🅂', '🅃', '🅄', '🅅', '🅆', '🅇', '🅈', '🅉']
}
const DIGITS = {
  bold: ['𝟎', '𝟏', '𝟐', '𝟑', '𝟒', '𝟓', '𝟔', '𝟕', '𝟖', '𝟗'],
  mono: ['𝟶', '𝟷', '𝟸', '𝟹', '𝟺', '𝟻', '𝟼', '𝟽', '𝟾', '𝟿'],
  double: ['𝟘', '𝟙', '𝟚', '𝟛', '𝟜', '𝟝', '𝟞', '𝟟', '𝟠', '𝟡'],
  circled: ['⓪', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨']
}
const config = {
  name: 'styletext',
  alias: ['styletext', 'styl'],
  category: 'tools',
  description: 'Ubah teks biasa jadi berbagai variasi font unik / fancy (Unicode)',
  usage: '.styletext <teks>'
}
function convert(text, map, digits) {
  return [...text].map((c) => {
    if (c >= 'a' && c <= 'z') return map[c.charCodeAt(0) - 97]
    if (c >= 'A' && c <= 'Z') {
      const low = map[c.toLowerCase().charCodeAt(0) - 97]
      return low
    }
    if (c >= '0' && c <= '9' && digits) return digits[c.charCodeAt(0) - 48]
    return c
  }).join('')
}
async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && m.quoted && m.quoted.text) text = m.quoted.text
  const arg = text.trim()
  try {
    if (!arg) { await m.reply('Contoh: .styletext <teks>\nContoh: .styletext halo dunia'); return }
    const out = []
    for (const [name, map] of Object.entries(MAPS)) out.push(`${name}: ${convert(arg, map, DIGITS[name])}`)
    await m.reply(out.join('\n'))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}
handler.command = ['style', 'styletext', 'styl']
handler.help = ['style <text>', 'styletext <teks>']
handler.tags = ['tools']
module.exports = handler