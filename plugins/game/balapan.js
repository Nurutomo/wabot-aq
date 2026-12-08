// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/balapan.js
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

const H = ['🐎 Kilat', '🐴 Badai', '🦄 Pelangi', '🐎 Petir', '🐴 Bayu']
let handler = async (m, { args, usedPrefix }) => {
  const u = global.db.data.users[m.sender]
  const bet = parseAmount(args[0], u.money)
  const pk = parseInt(args[1], 10)
  if (!bet || bet < 1000 || !(pk >= 1 && pk <= 5)) return m.reply(`Format: ${usedPrefix}balapan <taruhan> <1-5>\n${H.map((h, i) => `${i + 1}. ${h}`).join('\n')}`)
  if (bet > u.money) return m.reply(`Uangmu kurang. Saldo: ${rp(u.money)}`)
  const pos = H.map(() => 0)
  let w = -1
  while (w < 0) { pos.forEach((_, i) => (pos[i] += rand(0, 3))); const mx = Math.max(...pos); if (mx >= 20) w = pos.indexOf(mx) }
  const track = pos.map((p, i) => `${i + 1}. ${'▫️'.repeat(Math.min(p, 20) / 4 | 0)}${H[i].split(' ')[0]}${i === w ? ' 🏁' : ''}`)
  const ok = w === pk - 1
  u.money += ok ? bet * 4 : -bet; u.exp += 150
  await m.reply(`🏇 *BALAPAN KUDA*\n\n${track.join('\n')}\n\n🏆 *Juara:* ${H[w]}\n▬ *Pilihanmu:* ${H[pk - 1]}\n▬ *Hasil:* ${ok ? `MENANG +${rp(bet * 4)}` : `KALAH -${rp(bet)}`}\n▬ *Saldo:* ${rp(u.money)}`)
}
handler.help = ['balapan']
handler.tags = ['game']
handler.command = /^(balapan|horse|pacuankuda|bala|pa)$/i
module.exports = handler
