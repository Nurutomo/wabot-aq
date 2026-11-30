// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolemoji.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolemoji.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolemoji.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolemojiremove.js — buang emoji dari teks.

const config = {
  name: 'ftoolemojiremove',
  alias: ['ftoolemojiremove', 'emojiremove', 'hapusemoji', 'stripemoji', 'ftlm', 'mjr', 'hpsm', 'stri'],
  category: 'tools',
  description: 'Buang emoji dari teks, sisa teks bersih',
  usage: '.ftoolemojiremove <teks>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftoolemojiremove <teks ber-emoji>'
  const clean = arg.replace(/\p{Extended_Pictographic}/gu, '').replace(/\uFE0F/g, '').replace(/ +/g, ' ').trim()
  return clean || '(semua karakter adalah emoji — tidak ada sisa teks)'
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
handler.help = ['ftoolemojiremove <teks>']
handler.tags = ['tools']

module.exports = handler