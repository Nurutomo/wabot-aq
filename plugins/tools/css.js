// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-css.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-css.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-css.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/css.js): .css <template> — kirim snippet
// CSS siap pakai untuk pola layout/komponen umum. Tanpa API, tanpa key.
// Template ditulis ulang dari pengetahuan CSS standar.
const TEMPLATES = {
  flexbox: `.container {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 1rem;\n}`,
  grid: `.container {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 1rem;\n}`,
  center: `.center {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  min-height: 100vh;\n}`,
  card: `.card {\n  border-radius: 12px;\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);\n  padding: 1.5rem;\n  background: #ffffff;\n}`,
  button: `.btn {\n  padding: 0.75rem 1.5rem;\n  border: none;\n  border-radius: 8px;\n  background: #2563eb;\n  color: #ffffff;\n  cursor: pointer;\n}\n\n.btn:hover {\n  background: #1d4ed8;\n}`,
  navbar: `.navbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 1rem 2rem;\n  background: #111827;\n  color: #ffffff;\n}`,
  input: `.input {\n  width: 100%;\n  padding: 0.6rem 0.9rem;\n  border: 1px solid #d1d5db;\n  border-radius: 8px;\n  outline: none;\n}\n\n.input:focus {\n  border-color: #2563eb;\n}`,
  modal: `.modal {\n  position: fixed;\n  inset: 0;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  background: rgba(0, 0, 0, 0.5);\n}`
}

const config = {
  name: 'css',
  alias: [],
  category: 'tools',
  description: 'Generate snippet CSS siap pakai',
  usage: '.css <template>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const tpl = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0] || ''
  const names = Object.keys(TEMPLATES).join(', ')
  if (!tpl) {
    return m.reply(`🎨 *CSS Snippets*\n\nTemplate tersedia:\n${names}\n\nContoh: ${p}css flexbox`)
  }
  const snippet = TEMPLATES[tpl]
  if (!snippet) return m.reply(`❌ Template "${tpl}" tidak ada.\n\nPilih: ${names}`)
  await m.reply(`🎨 *CSS: ${tpl}*\n\n\`\`\`css\n${snippet}\n\`\`\``)
}

handler.command = ['css']
handler.help = ['css <template>']
handler.tags = ['tools']

module.exports = handler