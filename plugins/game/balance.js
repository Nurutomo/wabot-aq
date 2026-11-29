// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/balance.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data. Alias bal TIDAK dibawa (dipakai plugins/rpg/inv.js). Field bank tidak ada di user default target; dipakai (user.bank || 0).
// Stage 8 Batch A (2026-11-29): alias 'wallet' ditambahkan. File sumber Shiraori
// plugins/dompet.js (dompet|wallet|saldo) TIDAK disalin: dompet+saldo sudah
// dipakai file ini, dan isinya membawa subsistem ekonomi baru (pajak bank,
// biaya hidup, cap dompet 10jt, suratNikah, sendButton) yang mengubah money
// user di luar kontrak target — hanya kata 'wallet' yang dipetakan ke sini.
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

let handler = async (m) => {
  const u = global.db.data.users[m.sender]
  const bank = u.bank || 0
  await m.reply(`*DOMPET*\n\n▬ *Money:* ${rp(u.money)}\n▬ *Bank:* ${rp(bank)}\n▬ *Total:* ${rp(u.money + bank)}`)
}
handler.help = ['balance', 'wallet']
handler.tags = ['game']
handler.command = /^(balance|dompet|saldo|wallet|ba)$/i
module.exports = handler
