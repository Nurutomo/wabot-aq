// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/rpg/dailyrpg.js
// Perubahan: engine aurora (database/levelHelper/assets/config + contextInfo channel sumber) tidak ada di target; hadiah harian di-port ke field target (money/exp/limit; energi sumber -> limit). Cooldown memakai field baru lastdailyrpg agar tidak bentrok dengan .daily target (lastclaim).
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

function msToTime(duration) {
  const hours = Math.floor((duration / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((duration / (1000 * 60)) % 60)
  const seconds = Math.floor((duration / 1000) % 60)
  return `${hours} jam ${minutes} menit ${seconds} detik`
}
let handler = async (m, { isPrems }) => {
  const u = global.db.data.users[m.sender]
  const COOLDOWN = 86400000
  const lastClaim = u.lastdailyrpg || 0
  const now = Date.now()
  if (now - lastClaim < COOLDOWN) {
    const remaining = COOLDOWN - (now - lastClaim)
    return m.reply(`⏰ *SUDAH KLAIM*\n\n> Kamu sudah klaim hadiah harian hari ini\n> Kembali dalam: *${msToTime(remaining)}*`)
  }
  const expReward = isPrems ? 5000 : 1000
  const moneyReward = isPrems ? 25000 : 5000
  const limitReward = isPrems ? 10 : 3
  u.lastdailyrpg = now
  u.money += moneyReward
  u.exp += expReward
  u.limit += limitReward
  await m.reply(`🎁 *DAILY RPG*\n\n┃ 💵 Money: *+${rp(moneyReward)}*\n┃ 🚄 Exp: *+${expReward}*\n┃ 🎟️ Limit: *+${limitReward}*\n\n> ${isPrems ? '✨ Premium Bonus!' : 'Upgrade ke Premium untuk reward lebih!'}`)
}
handler.help = ['dailyrpg']
handler.tags = ['game']
handler.command = /^dailyrpg$|^da$/i
module.exports = handler
