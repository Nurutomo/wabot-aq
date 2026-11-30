// Migrated from plugins-foreign/rara-rewrite/rara-otherA-aicode.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-aicode.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-aicode.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aicode.js): AI review kode — terima kode
// (argumen / reply), minta AI mereview (error, saran perbaikan, Bahasa Indonesia).
// Referensi memakai layanan AI internal Rara (callAI); versi ini memakai klien
// AI tanpa key milik bot (lib/unlimitedai.cjs). Jawaban AI bisa salah — verifikasi
// sebelum dipakai.
const { UnlimitedAI } = require('../../lib/unlimitedai.cjs')

const COMMANDS = ['aicode', 'aicodev2']

const config = {
  name: 'aicode',
  alias: ['aicodev2', 'cdv'],
  category: 'smart',
  description: 'AI review kode — cari error & saran perbaikan (Bahasa Indonesia)',
  usage: 'aicode <kode> atau reply kode'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const code = String(ctx.text ?? '').trim() || (m.quoted ? String(m.quoted.text || m.quoted.caption || '').trim() : '')
  if (!code) {
    await m.reply(
      `💻 *AI CODE REVIEW*\n\n` +
      `AI review kode kamu — cari error & saran perbaikan.\n\n` +
      `Cara: ${p}aicode <kode> atau reply kode\n` +
      `Contoh: ${p}aicode function hello() { return 'hi' }`
    )
    return
  }
  if (code.length > 4000) {
    await m.reply('❌ Kode terlalu panjang (maks 4000 karakter). Potong jadi bagian kecil.')
    return
  }
  try {
    await react(m, '🧠')
    const result = await UnlimitedAI(
      `Review kode berikut, jelaskan error jika ada, dan berikan saran perbaikan. Balas dalam Bahasa Indonesia, ringkas dan jelas:\n\n${code}`
    )
    await m.reply(`💻 *AI CODE REVIEW*\n\n${String(result || 'AI tidak memberikan jawaban.').slice(0, 3500)}\n\n_Verifikasi saran AI sebelum dipakai._`)
    await react(m, '🐣')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal review kode: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "cdv"]
handler.help = ['aicode <kode>']
handler.tags = ['smart']

module.exports = handler