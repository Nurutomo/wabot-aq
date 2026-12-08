// Migrated from plugins-foreign/rara-rewrite/rara-otherA-mlhero.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-mlhero.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-mlhero.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/misc/mlhero.js): tanpa argumen = daftar hero Mobile
// Legends; dengan nama hero = tampilkan info hero (role, difficulty, power —
// diacak tiap panggil). Daftar nama hero adalah data faktual publik game; tabel
// di bawah ditulis ulang dari pengetahuan umum, bukan disalin dari referensi.
const HEROES = [
  'Akai', 'Alice', 'Alucard', 'Argus', 'Atlas', 'Balmond', 'Baxia', 'Belerick',
  'Carmilla', 'Chou', 'Claude', 'Diggie', 'Esmeralda', 'Fanny', 'Franco', 'Gatotkaca',
  'Granger', 'Guinevere', 'Gusion', 'Harith', 'Harley', 'Helcurt', 'Irithel', 'Johnson',
  'Kagura', 'Karina', 'Karrie', 'Khufra', 'Kimmy', 'Lancelot', 'Layla', 'Lesley',
  'Ling', 'Lolita', 'Lylia', 'Masha', 'Miya', 'Nana', 'Odette', 'Popol and Kupa',
  'Rafaela', 'Ruby', 'Selena', 'Silvanna', 'Thamuz', 'Tigreal', 'Valir', 'Wanwan',
  'X.Borg', 'Zhask', 'Zilong'
]
const ROLES = ['Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support']
const DIFFICULTY = ['Easy', 'Normal', 'Hard', 'Very Hard']
const COMMANDS = ['mlhero', 'hero', 'mobilelegends']

const config = {
  name: 'mlhero',
  alias: ['hero', 'mobilelegends', 'mob'],
  category: 'misc',
  description: 'Info hero Mobile Legends',
  usage: 'mlhero <nama hero>'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

async function handler(m, ctx = {}) {
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    await react(m, '🕒')
    if (!arg) {
      const list = HEROES.map((h, i) => `${i + 1}. ${h}`).join('\n')
      await m.reply(`🎮 *DAFTAR HERO ML*\n\n${list}\n\nCara: ${p}mlhero <nama hero>\nContoh: ${p}mlhero Lancelot`)
      await react(m, '🐣')
      return
    }
    const hero = HEROES.find((h) => h.toLowerCase().includes(arg.toLowerCase()))
    if (!hero) {
      await react(m, '🚫')
      await m.reply(`❌ Hero "${arg}" tidak ditemukan.\nKetik ${p}mlhero untuk daftar hero.`)
      return
    }
    const role = pick(ROLES)
    const diff = pick(DIFFICULTY)
    const power = Math.floor(Math.random() * 500) + 100
    await m.reply(`🎮 *ML HERO — ${hero}*\n\n🏷️ Role: ${role}\n⚡ Difficulty: ${diff}\n💪 Power: ${power}\n\n_Catatan: role/difficulty/power diacak tiap panggil sebagai hiburan, bukan data resmi Moonton._`)
    await react(m, '🐣')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "mob"]
handler.help = ['mlhero <nama hero>']
handler.tags = ['misc']

module.exports = handler