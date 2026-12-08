// Migrated from plugins-foreign/rara-rewrite/rara-otherA-aiquran.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-aiquran.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-aiquran.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aiquran.js): cari ayat Al-Quran dari topik
// berbahasa natural — surah, ayat, teks Arab (bila tahu), terjemahan Bahasa
// Indonesia, maks 3 ayat. Referensi memakai layanan AI internal Rara; versi ini
// memakai klien AI tanpa key milik bot (lib/unlimitedai.cjs). Jawaban AI bisa
// salah — selalu verifikasi dengan mushaf.
const { UnlimitedAI } = require('../../lib/unlimitedai.cjs')

const COMMANDS = ['aiquran', 'aiquran2']

const config = {
  name: 'aiquran',
  alias: ['aiquran2', 'aiq', 'aiqu'],
  category: 'smart',
  description: 'Cari ayat Al-Quran dari topik berbahasa natural (AI)',
  usage: 'aiquran <topik>'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const query = String(ctx.text ?? '').trim()
  if (!query) {
    await m.reply(
      `📖 *AI QURAN*\n\n` +
      `Cari ayat Al-Quran dari topik berbahasa natural.\n\n` +
      `Cara: ${p}aiquran <topik>\n` +
      `Contoh: ${p}aiquran ayat tentang sabar`
    )
    return
  }
  try {
    await react(m, '🧠')
    const result = await UnlimitedAI(
      `Cari ayat Al-Quran yang berkaitan dengan: "${query}". Berikan surah, nomor ayat, teks Arab (jika tahu), dan terjemahan dalam Bahasa Indonesia. Maksimal 3 ayat. Jawab ringkas dalam Bahasa Indonesia.`
    )
    await m.reply(`📖 *AI QURAN — ${query}*\n\n${String(result || 'AI tidak memberikan jawaban.').slice(0, 3500)}\n\n_Verifikasi ayat dengan mushaf — jawaban AI bisa salah._`)
    await react(m, '🐣')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal mencari ayat: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "aiq", "aiqu"]
handler.help = ['aiquran <topik>']
handler.tags = ['smart']

module.exports = handler