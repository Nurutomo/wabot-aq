// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-spell.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-spell.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-spell.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/spell.js): .spell/.spellcheck <kata> —
// cek ejaan kata Inggris lewat kamus publik gratis; kata ditemukan = ejaan
// benar (tampilkan definisi pertama + fonetik bila ada), kata tidak ada =
// "tidak ditemukan di kamus". Endpoint: api.dictionaryapi.dev (tanpa key).
const axios = require('axios')

const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'spell',
  alias: ['spellcheck', 'spel'],
  category: 'tools',
  description: 'Cek ejaan kata Inggris (kamus gratis)',
  usage: '.spell <kata>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const word = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || ''
  if (!word) return m.reply(`🔤 *Spell Check*\n\nCek ejaan kata Inggris.\n\nContoh: ${p}spell receive\nContoh: ${p}spell beautiful`)
  if (!/^[a-zA-Z'-]+$/.test(word)) return m.reply('❌ Masukkan satu kata Inggris (huruf saja).')
  try {
    const res = await axios.get(API + encodeURIComponent(word.toLowerCase()), {
      timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    if (res.status === 404 || !Array.isArray(res.data) || !res.data.length) {
      return m.reply(`🔤 *Spell Check*\n\nKata: *${word}*\nHasil: ❌ Tidak ditemukan di kamus — kemungkinan salah eja.`)
    }
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
    const entry = res.data[0]
    const phonetic = entry.phonetic || entry.phonetics?.find((x) => x.text)?.text || ''
    const meaning = entry.meanings?.[0]
    const def = meaning?.definitions?.[0]?.definition || ''
    const pos = meaning?.partOfSpeech || ''
    const lines = [`🔤 *Spell Check*`, '', `Kata: *${entry.word || word}*`, 'Hasil: ✅ Ejaan benar!']
    if (phonetic) lines.push(`Pengucapan: ${phonetic}`)
    if (pos) lines.push(`Jenis: ${pos}`)
    if (def) lines.push(`Arti: ${def}`)
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ Spell check gagal: ${String(e?.message || e).slice(0, 150)}`)
  }
}

handler.command = ['spell', 'spellcheck', 'spel']
handler.help = ['spell <kata>']
handler.tags = ['tools']

module.exports = handler