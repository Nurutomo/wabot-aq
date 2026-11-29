// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/crash.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
// Port parseAmount/duration dari src/lib/game.js (xorizn-bot)
function parseAmount(raw, all) {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  if (s === 'all' || s === 'semua') return all
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}
function duration(ms) {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const d = s % 60
  return [h && `${h} jam`, m && `${m} menit`, (d || (!h && !m)) && `${d} detik`].filter(Boolean).join(' ')
}
function userOf(jid) { return String(jid || '').split('@')[0].split(':')[0] }

// .crash <taruhan> [target x] — pesawat naik; kalau target tercapai sebelum jatuh, menang
let handler = async (m, { args, usedPrefix }) => {
  const u = global.db.data.users[m.sender]
  const bet = parseAmount(args[0], u.money)
  const target = Math.min(50, Math.max(1.1, Number(String(args[1] || '2').replace(',', '.')) || 2))
  if (!bet || bet < 1000) return m.reply(`Format: ${usedPrefix}crash <taruhan> [target]\nContoh: ${usedPrefix}crash 5000 2.5\nMinimal taruhan Rp1.000.`)
  if (bet > u.money) return m.reply(`Uangmu kurang. Saldo: ${rp(u.money)}`)
  // crash point dengan house edge ~4% (sama seperti sumber)
  const r = Math.random()
  const crash = Math.max(1, Math.floor((96 / (r * 100 + 1e-9)) * 100) / 100)
  const cp = Math.min(crash, 1000)
  const win = cp >= target
  u.money += win ? Math.floor(bet * (target - 1)) : -bet
  u.exp += 200
  const trail = '🚀' + '▫️'.repeat(Math.min(10, Math.floor(cp)))
  await m.reply([
    `${win ? '🏆' : '💥'} *CRASH*`, '', trail, '',
    `▬ *Pesawat jatuh di:* ${cp.toFixed(2)}x`, `▬ *Targetmu:* ${target.toFixed(2)}x`, `▬ *Taruhan:* ${rp(bet)}`,
    `▬ *Hasil:* ${win ? `MENANG +${rp(Math.floor(bet * (target - 1)))}` : `KALAH -${rp(bet)}`}`, `▬ *Saldo:* ${rp(u.money)}`
  ].join('\n'))
}
handler.help = ['crash']
handler.tags = ['game']
handler.command = /^(crash|pesawat|pes)$/i
module.exports = handler
