// Adaptasi dari xorizn-bot (ISC) src/plugins/info/topcmd.js — Stage 7 Batch B (2026-11-29).
// Perubahan:
// - Store xorizn lib/cmdstats (butuh hook runtime xorizn) diganti lib/cmdstats.js
//   target (data/cmdstats.json) yang dicatat dari handler.js. API-nya sama:
//   hit/topCmds/userStat/total, jadi logika plugin dipertahankan.
// - Helper bar() dari xorizn lib/fx di-inline (satu fungsi, tanpa lib xorizn).
// - Kontrak engine xorizn (run: { command, args, sender, reply, prefix }) ->
//   kontrak target wabot-aq: (m, { conn, args, text, usedPrefix, command }), m.reply.
// - Tanpa API.
const cs = require('../../lib/cmdstats')

const bar = (pct, n = 10) => {
  const f = Math.max(0, Math.min(n, Math.round((pct / 100) * n)))
  return '▰'.repeat(f) + '▱'.repeat(n - f)
}

let handler = async (m, { conn, args, text, usedPrefix, command }) => {
  const _ALIASMAP = { 'cm': 'cmdpopuler', 'riwa': 'riwayat', 'myu': 'myusage' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const prefix = usedPrefix || '.'
  const mine = command === 'riwayat' || command === 'myusage' || ['saya', 'me'].includes(((args && args[0]) || '').toLowerCase())
  if (mine) {
    const u = cs.userStat(m.sender)
    const top = Object.entries(u.cmds).sort((a, b) => b[1] - a[1]).slice(0, 8)
    if (!u.n) return m.reply('Kamu belum punya riwayat pemakaian.')
    const mx = top[0][1]
    return m.reply(`📜 *RIWAYAT PEMAKAIANMU*\n\n▬ *Total perintah:* ${u.n}\n\n${top.map(([c, n], i) => `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${prefix}${c} — ${n}x\n   ${bar((n / mx) * 100, 10)}`).join('\n')}`)
  }
  const top = cs.topCmds(10)
  if (!top.length) return m.reply('Belum ada data pemakaian.')
  const mx = top[0][1]
  await m.reply(`📊 *PERINTAH TERPOPULER*\n\n▬ *Total pemakaian:* ${cs.total()}\n\n${top.map(([c, n], i) => `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${prefix}${c} — ${n}x\n   ${bar((n / mx) * 100, 10)}`).join('\n')}\n\n💡 ${prefix}riwayat untuk riwayat pribadimu`)
}

handler.help = ['topcmd', 'cmdpopuler', 'riwayat', 'myusage']
handler.tags = ['info']
handler.command = /^(topcmd|cmdpopuler|riwayat|myusage|cm|riwa|myu)$/i

module.exports = handler
