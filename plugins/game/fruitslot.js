// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/fruitslot.js
// Perubahan: Sumber mengirim game sebagai kartu HTML Meta AI (botForwardedMessage + signature/cert, lib/fa tidak ada di target) sehingga TIDAK bisa di-port apa adanya; ditulis ulang sebagai slot teks 3x3 dengan simbol, taruhan, dan pengali dari logika sumber (3 sama sebaris = menang; buah x5, 💎 x10, 7️⃣ x20; garis: 3 baris + 2 diagonal).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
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

const SYM = ['🍒', '🍒', '🍋', '🍋', '🍇', '🍉', '🍊', '⭐', '💎', '7️⃣']
const MULT = { '🍒': 5, '🍋': 5, '🍇': 5, '🍉': 5, '🍊': 5, '⭐': 5, '💎': 10, '7️⃣': 20 }
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 4, 8], [2, 4, 6]]
let handler = async (m, { args, usedPrefix }) => {
  const u = global.db.data.users[m.sender]
  const bet = parseAmount(args[0], u.money) || 1000
  if (bet < 500) return m.reply(`Taruhan minimal Rp500.\nContoh: ${usedPrefix}fruitslot 5000`)
  if (bet > u.money) return m.reply(`Uangmu kurang. Saldo: ${rp(u.money)}`)
  u.money -= bet
  const grid = Array.from({ length: 9 }, () => pick(SYM))
  let win = 0
  const hits = []
  for (const [a, b, c] of LINES) {
    if (grid[a] === grid[b] && grid[b] === grid[c]) { win += bet * MULT[grid[a]]; hits.push(grid[a]) }
  }
  u.money += win
  u.exp += 50
  const rows = [0, 1, 2].map((r) => `┃ ${grid.slice(r * 3, r * 3 + 3).join(' │ ')} ┃`)
  await m.reply([
    '🍒 *FRUIT SLOT*', '',
    ...rows, '',
    `▬ *Taruhan:* ${rp(bet)}`,
    win ? `🎉 *MENANG!* ${hits.join(' ')} +${rp(win)}` : '😢 Belum beruntung, coba lagi!',
    `▬ *Saldo:* ${rp(u.money)}`,
    '',
    '_3 simbol sama sebaris/diagonal = menang (buah x5, 💎 x10, 7️⃣ x20)_'
  ].join('\n'))
}
handler.help = ['fruitslot']
handler.tags = ['game']
handler.command = /^fruitslot$|^fru$/i
module.exports = handler
