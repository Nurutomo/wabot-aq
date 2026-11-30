// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/deposit.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data. Field bank tidak ada di user default target; dipakai (user.bank || 0) dan dibuat saat pertama deposit.
// Stage 8 Batch A (2026-11-29): alias 'tabung' ditambahkan. File sumber HITOSHIMD
// plugins/economy/bank.js (tabung/deposit/tarik/withdraw) TIDAK disalin utuh:
// deposit/tarik/withdraw sudah dipakai plugins/game/deposit.js + withdraw.js
// target (termasuk dukungan 'all' + k/rb/jt); hanya kata 'tabung' yang baru.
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

let handler = async (m, { args, usedPrefix }) => {
  const u = global.db.data.users[m.sender]
  if (u.bank === undefined) u.bank = 0
  const amount = parseAmount(args[0], u.money)
  if (!amount) return m.reply(`Masukkan jumlah.\nContoh: ${usedPrefix}deposit 10000 atau ${usedPrefix}deposit all`)
  if (amount > u.money) return m.reply(`Money kamu tidak cukup. Money: ${rp(u.money)}`)
  u.money -= amount
  u.bank += amount
  await m.reply(`Berhasil menyimpan ${rp(amount)} ke bank.\n▬ Money: ${rp(u.money)}\n▬ Bank: ${rp(u.bank)}`)
}
handler.help = ['deposit', 'tabung']
handler.tags = ['game']
handler.command = /^(dep|deposit|tabung|depo)$/i
module.exports = handler
