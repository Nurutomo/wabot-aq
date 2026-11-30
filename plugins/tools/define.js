// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-define.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-define.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-define.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/define.js): mencari definisi/arti kata
// dalam bahasa Inggris. Implementasi ini ditulis dari nol memakai
// api.dictionaryapi.dev (publik, tanpa key).
const config = {
  name: 'define',
  alias: [], // 'kamus' DITRIM 2026-11-29 (cek dispatch gabungan Wave 1: bentrok dgn rara-otherA-kamus.js — kamus tetap di sana)
  category: 'tools',
  description: 'Mencari definisi / arti kata dalam bahasa Inggris (dictionaryapi.dev)',
  usage: '.define <kata>'
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const word = text.trim().split(/\s+/)[0] || ''
  try {
    if (!word) { await m.reply('Contoh: .define <kata>\nContoh: .define serendipity'); return }
    const res = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word), { signal: AbortSignal.timeout(20000) })
    if (res.status === 404) { await m.reply(`Kata "${word}" tidak ditemukan di kamus.`); return }
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const entries = await res.json()
    const e = entries[0]
    const lines = [`Kata: ${e.word}${e.phonetic ? ' (' + e.phonetic + ')' : ''}`]
    for (const meaning of (e.meanings || []).slice(0, 3)) {
      lines.push(`\n[${meaning.partOfSpeech}]`)
      for (const d of (meaning.definitions || []).slice(0, 3)) {
        lines.push(`• ${d.definition}`)
        if (d.example) lines.push(`  Contoh: "${d.example}"`)
      }
      if (meaning.synonyms?.length) lines.push(`Sinonim: ${meaning.synonyms.slice(0, 5).join(', ')}`)
    }
    await m.reply(lines.join('\n'))
  } catch (err) {
    await m.reply(`❌ ${command} gagal: ${String(err?.message || err).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['define <kata>']
handler.tags = ['tools']

module.exports = handler