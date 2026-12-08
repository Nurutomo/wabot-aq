// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-wordchain.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-wordchain.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-wordchain.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: wordchain (plugins/smart/wordchain.js) — game sambung
// kata per grup: start/stop/play/score/history; kata harus mulai dari huruf
// terakhir kata sebelumnya, tidak boleh diulang. Daftar kata ditulis dari nol.
// State in-memory per chat (game grup hilang saat restart — sama seperti game
// bot pada umumnya); skor disimpan di global.db.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const WORDS = ['apel', 'ular', 'rumah', 'harimau', 'unta', 'ayam', 'mangga', 'gajah', 'hewan', 'nanas', 'sapi', 'ikan', 'naga', 'angsa', 'alpukat', 'tomat', 'tikus', 'singa', 'elang', 'gurita', 'anggur', 'rambutan', 'nangka', 'kucing', 'gitar', 'rusa', 'semut', 'tupai', 'ibu', 'ubi', 'kelinci', 'pisang', 'gagak', 'kuda', 'anjing', 'guru', 'tangga']
const GAMES = new Map()

const config = {
  name: 'wordchain',
  alias: ['wordchain', 'wrdc'],
  category: 'other',
  description: 'Game sambung kata di grup',
  usage: '.wordchain start | .wordchain play <kata> | .wordchain score | .wordchain history | .wordchain stop'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.wordchainScores) s.wordchainScores = {}
  const [subRaw, ...restArr] = text.split(' ')
  const sub = (subRaw || '').toLowerCase()
  const arg = esc(restArr.join(' ')).toLowerCase()
  const HELP = '🔗 *Word Chain*\n\n' + p + 'wordchain start — mulai game\n' + p + 'wordchain play <kata> — sambung kata\n' + p + 'wordchain score — skor pemain\n' + p + 'wordchain history — kata terakhir\n' + p + 'wordchain stop — akhiri game (admin/owner)'
  const game = GAMES.get(m.chat)

  if (!sub || sub === 'help') return m.reply(HELP)

  if (sub === 'start') {
    if (game) return m.reply('🔗 Game masih aktif. Ketik ' + p + 'wordchain stop.')
    const startWord = WORDS[Math.floor(Math.random() * WORDS.length)]
    GAMES.set(m.chat, { chain: [startWord], used: new Set([startWord]), startedBy: m.sender, startedAt: Date.now() })
    return m.reply('🔗 *Word Chain dimulai!*\n\nKata pertama: *' + startWord + '*\nLanjutkan dengan kata yang diawali huruf *' + startWord.slice(-1).toUpperCase() + '*\n\nContoh: ' + p + 'wordchain play ' + startWord.slice(-1) + '... ')
  }

  if (sub === 'play') {
    if (!game) return m.reply('🔗 Belum ada game. Ketik ' + p + 'wordchain start untuk mulai.')
    const word = arg.replace(/[^a-z]/g, '')
    if (!word || word.length < 2) return m.reply('❌ Kata gak valid nih! Hanya huruf, min 2 karakter')
    const last = game.chain[game.chain.length - 1]
    const expected = last.slice(-1)
    if (word[0] !== expected) return m.reply('🔗 Salah! Kata harus mulai dari huruf ' + expected.toUpperCase() + '\nKata kamu: ' + word + ' (mulai dari ' + word[0].toUpperCase() + ')')
    if (game.used.has(word)) return m.reply('🔗 Kata "' + word + '" sudah dipakai sebelumnya! Carikan kata lain.')
    game.chain.push(word)
    game.used.add(word)
    const key = m.chat + '_' + m.sender
    s.wordchainScores[key] = (s.wordchainScores[key] || 0) + 1
    saveDb()
    const next = word.slice(-1).toUpperCase()
    return m.reply('✅ *' + word + '* diterima! (chain: ' + game.chain.length + ' kata)\n\nLanjut, huruf: *' + next + '*\nSkor kamu: ' + s.wordchainScores[key])
  }

  if (sub === 'score') {
    if (!game) return m.reply('🔗 Belum ada game.')
    const rows = Object.entries(s.wordchainScores).filter(([k]) => k.startsWith(m.chat + '_')).sort((a, b) => b[1] - a[1]).slice(0, 10)
    if (!rows.length) return m.reply('🔗 Belum ada skor.')
    const list = rows.map(([k, v], i) => (i + 1) + '. @' + phone(k.split('_').slice(1).join('_')) + ' — ' + v + ' kata').join('\n')
    const mentions = rows.map(([k]) => k.split('_').slice(1).join('_'))
    return m.reply('🏆 *Word Chain Scores*\nChain: ' + game.chain.length + ' kata\n\n' + list, { mentions })
  }

  if (sub === 'history') {
    if (!game) return m.reply('🔗 Belum ada game.')
    const list = game.chain.slice(-15).join(' → ')
    return m.reply('📜 *Word Chain History*\nKata terakhir (' + game.chain.length + ' total):\n' + list)
  }

  if (sub === 'stop') {
    if (!game) return m.reply('🔗 Belum ada game.')
    if (!ctx.isAdmin && !ctx.isOwner && game.startedBy !== m.sender) return m.reply('🔗 Khusus admin/owner atau yang memulai game.')
    GAMES.delete(m.chat)
    return m.reply('🔗 *Word Chain Selesai*\n\nTotal chain: ' + game.chain.length + ' kata\nKata terakhir: ' + game.chain[game.chain.length - 1] + '\n\nKetik ' + p + 'wordchain start untuk main lagi.')
  }

  return m.reply(HELP)
}

handler.command = ['wordchain', 'wrdc']
handler.help = ['wordchain start', 'wordchain play <kata>', 'wordchain score', 'wordchain history', 'wordchain stop']
handler.tags = ['other']
module.exports = handler