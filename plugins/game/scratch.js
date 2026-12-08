// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/scratch.js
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

const SYM = ['🍒', '🍋', '🍇', '⭐', '💎', '7️⃣']
const PRIZE = { '🍒': 2, '🍋': 3, '🍇': 5, '⭐': 8, '💎': 15, '7️⃣': 30 }
let handler = async (m) => {
  const u = global.db.data.users[m.sender]
  if (u.money < 2000) return m.reply('Uangmu kurang dari Rp2.000.')
  const left = (u.lastScratch || 0) + 8000 - Date.now()
  if (left > 0) return m.reply(`Tunggu ${duration(left)} lagi.`)
  u.money -= 2000; u.lastScratch = Date.now()
  const grid = Array.from({ length: 9 }, () => pick(SYM))
  // peluang menang sengaja diatur ±18% (sama seperti sumber)
  if (Math.random() < 0.18) { const s = pick(SYM); const row = rand(0, 2); for (let i = 0; i < 3; i++) grid[row * 3 + i] = s }
  let win = 0, hit = ''
  for (let r = 0; r < 3; r++) { const [a, b, c] = grid.slice(r * 3, r * 3 + 3); if (a === b && b === c) { win += 2000 * PRIZE[a]; hit = a } }
  u.money += win; u.exp += 100
  const rows = [0, 1, 2].map((r) => `┃ ${grid.slice(r * 3, r * 3 + 3).join(' │ ')} ┃`)
  await m.reply([`🎟️ *KARTU GOSOK*`, '', ...rows, '', win ? `🎉 *JACKPOT ${hit}${hit}${hit}!* +${rp(win)}` : '😢 Belum beruntung, coba lagi!', `▬ *Saldo:* ${rp(u.money)}`].join('\n'))
}
handler.help = ['scratch']
handler.tags = ['game']
handler.command = /^(gosok|kartugosok|scratch|kar|scr)$/i
module.exports = handler
