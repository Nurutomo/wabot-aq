// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/taruhdadu.js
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

const FACE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅']
let handler = async (m, { args, usedPrefix }) => {
  const u = global.db.data.users[m.sender]
  const bet = parseAmount(args[0], u.money)
  const choice = (args[1] || '').toLowerCase()
  if (!bet || bet < 500 || !['tinggi', 'rendah', '7', 'tujuh'].includes(choice)) return m.reply(`Format: ${usedPrefix}taruhdadu <taruhan> <tinggi|rendah|7>\nContoh: ${usedPrefix}taruhdadu 5000 tinggi`)
  if (bet > u.money) return m.reply(`Uangmu kurang. Saldo: ${rp(u.money)}`)
  const a = rand(1, 6), b = rand(1, 6), t = a + b
  const res = t === 7 ? '7' : t > 7 ? 'tinggi' : 'rendah'
  const mult = res === '7' ? 4 : 1
  const ok = res === (choice === 'tujuh' ? '7' : choice)
  const delta = ok ? bet * mult : -bet
  u.money += delta; u.exp += 100
  await m.reply(`🎲 *TARUH DADU*\n\n${FACE[a]} ${FACE[b]}  →  *${t}* (${res.toUpperCase()})\n\n▬ *Pilihanmu:* ${choice}\n▬ *Hasil:* ${ok ? `MENANG +${rp(delta)}` : `KALAH -${rp(bet)}`}\n▬ *Saldo:* ${rp(u.money)}`)
}
handler.help = ['taruhdadu']
handler.tags = ['game']
handler.command = /^(dadubet|dicebet|taruhdadu|dad|dic|ta)$/i
module.exports = handler
