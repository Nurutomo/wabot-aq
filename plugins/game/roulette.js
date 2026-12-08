// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/roulette.js
// Perubahan: Tombol lib/interactive.js + lib/richgame.js (sendGame/parseBet/btn) tidak ada di target; diganti teks + parseAmount inline. Peluang/pembayaran sama (merah/hitam x2, hijau x14, angka x36).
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

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
const colorOf = (n) => (n === 0 ? 'hijau' : RED.has(n) ? 'merah' : 'hitam')
const ICON = { merah: '🔴', hitam: '⚫', hijau: '🟢' }
let handler = async (m, { args, usedPrefix }) => {
  const first = (args[0] || '').toLowerCase()
  const isColor = ['merah', 'hitam', 'hijau'].includes(first)
  const isNum = /^\d{1,2}$/.test(first) && Number(first) <= 36
  const rawBet = isColor || isNum ? args[1] : args[0]
  const u = global.db.data.users[m.sender]
  const bet = parseAmount(rawBet, u.money)
  if (!bet || bet < 1000) return m.reply(`Masukkan taruhan (minimal Rp1.000).\nContoh: ${usedPrefix}roulette merah 5000  atau  ${usedPrefix}roulette 17 1000`)
  if (bet > u.money) return m.reply(`Uangmu kurang. Saldo: ${rp(u.money)}`)
  if (!isColor && !isNum) {
    return m.reply(`🎡 *ROULETTE*\n\nTaruhan: ${rp(bet)}\n🔴 Merah / ⚫ Hitam = x2\n🟢 Hijau (0) = x14\nAngka 0-36 = x36\n\nContoh: ${usedPrefix}roulette merah ${bet} • ${usedPrefix}roulette 17 ${bet}`)
  }
  const n = rand(0, 36)
  const color = colorOf(n)
  let mult = 0
  if (isNum && Number(first) === n) mult = 36
  else if (isColor && first === color) mult = color === 'hijau' ? 14 : 2
  const change = mult ? bet * (mult - 1) : -bet
  u.money += change
  await m.reply([
    '🎡 *ROULETTE*', '',
    `Bola jatuh di: ${ICON[color]} *${n}* (${color})`,
    `Tebakanmu: ${isNum ? first : `${ICON[first]} ${first}`}`, '',
    mult ? `🎉 Menang x${mult}! +${rp(change)}` : `💀 Kalah. -${rp(bet)}`,
    `Money: ${rp(u.money)}`
  ].join('\n'))
}
handler.help = ['roulette']
handler.tags = ['game']
handler.command = /^(roda|rolet|roulette|ro)$/i
module.exports = handler
