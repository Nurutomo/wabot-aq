// Migrated from plugins-foreign/rara-rewrite/rara-otherA-edulb.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-edulb.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-edulb.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/eduleaderboard.js): leaderboard belajar —
// peringkat pilihan ganda (akurasi) & essay (rata-rata) dari skor yang dicatat
// saat main .soal/.essay. Ditulis ulang dari nol membaca store memori bersama
// (globalThis.__raraOtherA_edu). Sub: global (default), pg, essay, profil.
const COMMANDS = ['eduleaderboard', 'edulb']

const config = {
  name: 'eduleaderboard',
  alias: ['edulb', 'edu'],
  category: 'education',
  description: 'Leaderboard belajar — peringkat PG & essay dari skor .soal/.essay',
  usage: 'edulb | edulb pg | edulb essay | edulb profil'
}

function getMedal(pos) {
  return ['🥇', '🥈', '🥉'][pos] || `${pos + 1}.`
}
function getRankTitle(level) {
  if (level >= 80) return 'Master'
  if (level >= 60) return 'Expert'
  if (level >= 40) return 'Menengah'
  return 'Pemula'
}
function allUsers() {
  const s = globalThis.__raraOtherA_edu?.scores || {}
  return Object.entries(s).map(([id, u]) => ({ id, ...u }))
}
function mcAcc(u) {
  return u.mcTotal ? Math.round((u.mcCorrect / u.mcTotal) * 100) : 0
}
function essayAvg(u) {
  return u.essayTotal ? Math.round(u.essayScore / u.essayTotal) : 0
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'edu': 'eduleaderboard' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const cmd = String(args[0] || '').toLowerCase()
  const users = allUsers()
  if (cmd === 'profil') {
    const u = users.find((x) => x.id === m.sender)
    if (!u) { await m.reply(`Belum ada data. Main dulu: ${p}soal sd matematika`); return }
    await m.reply(
      `📊 *PROFIL BELAJAR — ${u.name}*\n\n` +
      `▪ Pilihan ganda: ${u.mcCorrect}/${u.mcTotal} benar (${mcAcc(u)}%)\n` +
      `▪ Essay: ${u.essayTotal} soal, rata-rata ${essayAvg(u)}/100\n` +
      `▪ Gelar: ${getRankTitle(Math.max(mcAcc(u), essayAvg(u)))}`
    )
    return
  }
  if (!users.length) {
    await m.reply(`Belum ada data leaderboard.\n\nMain quiz dulu: ${p}soal sd matematika 5`)
    return
  }
  const pgRanked = [...users].filter((u) => (u.mcTotal || 0) > 0).sort((a, b) => mcAcc(b) - mcAcc(a))
  const essayRanked = [...users].filter((u) => (u.essayTotal || 0) > 0).sort((a, b) => essayAvg(b) - essayAvg(a))
  if (cmd === 'pg' || cmd === 'abcd' || cmd === 'pilihanganda') {
    if (!pgRanked.length) { await m.reply('Belum ada data PG.\n\nMain dulu: ' + p + 'soal sd matematika'); return }
    const lines = ['📊 *LEADERBOARD — PILIHAN GANDA*', '']
    pgRanked.slice(0, 10).forEach((u, i) => {
      lines.push(`${getMedal(i)} ${(u.name || u.id.split('@')[0]).slice(0, 15)} — ${mcAcc(u)}% (${u.mcCorrect}/${u.mcTotal})`)
    })
    await m.reply(lines.join('\n'))
    return
  }
  if (cmd === 'essay') {
    if (!essayRanked.length) { await m.reply('Belum ada data essay.\n\nMain dulu: ' + p + 'essay sma bindo'); return }
    const lines = ['📊 *LEADERBOARD — ESSAY*', '']
    essayRanked.slice(0, 10).forEach((u, i) => {
      lines.push(`${getMedal(i)} ${(u.name || u.id.split('@')[0]).slice(0, 15)} — ${essayAvg(u)}/100 (${u.essayTotal} soal)`)
    })
    await m.reply(lines.join('\n'))
    return
  }
  const lines = ['📊 *LEADERBOARD BELAJAR*', '', 'Pilihan Ganda:']
  if (!pgRanked.length) lines.push('Belum ada data PG')
  else pgRanked.slice(0, 10).forEach((u, i) => lines.push(`${getMedal(i)} ${(u.name || u.id.split('@')[0]).slice(0, 15)} ${mcAcc(u)}%`))
  lines.push('', 'Essay:')
  if (!essayRanked.length) lines.push('Belum ada data essay')
  else essayRanked.slice(0, 10).forEach((u, i) => lines.push(`${getMedal(i)} ${(u.name || u.id.split('@')[0]).slice(0, 15)} ${essayAvg(u)}/100`))
  lines.push('', `Ketik ${p}edulb pg untuk detail PG`, `Ketik ${p}edulb essay untuk detail essay`, `Ketik ${p}edulb profil untuk profil kamu`)
  await m.reply(lines.join('\n'))
}

handler.command = [...COMMANDS, "edu"]
handler.help = ['edulb', 'edulb pg', 'edulb essay']
handler.tags = ['education']

module.exports = handler