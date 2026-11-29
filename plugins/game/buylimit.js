// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/buylimit.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data. Target plugins/xp/buylimit.js hanya memakai command buy (beli limit pakai XP); command belilimit/buylimit bebas, jadi dipasang.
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

const PRICE = 5000
let handler = async (m, { args, usedPrefix }) => {
  const u = global.db.data.users[m.sender]
  const qty = parseAmount(args[0], Math.floor(u.money / PRICE))
  if (!qty) return m.reply(`Limit kamu: ${u.limit}\nHarga: ${rp(PRICE)} per limit\nContoh: ${usedPrefix}buylimit 10`)
  if (qty > 1000) return m.reply('Maksimal beli 1.000 limit sekali transaksi.')
  const cost = qty * PRICE
  if (u.money < cost) return m.reply(`Money tidak cukup. Butuh ${rp(cost)}, kamu punya ${rp(u.money)}.`)
  u.money -= cost
  u.limit += qty
  await m.reply(`Berhasil membeli ${qty} limit seharga ${rp(cost)}.\nLimit sekarang: ${u.limit}`)
}
handler.help = ['buylimit']
handler.tags = ['game']
handler.command = /^(belilimit|buylimit|bel|buyl)$/i
module.exports = handler
