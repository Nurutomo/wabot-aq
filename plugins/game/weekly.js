// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/weekly.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data. Command weekly/monthly TIDAK dibawa (dipakai plugins/rpg/weekly.js dan plugins/rpg/monthly.js target); hanya bulanan/mingguan sebagai alias. Hadiah disamakan dengan .weekly/.monthly target (bukan nominal sumber 250rb-2jt yang tidak cocok dengan ekonomi target): mingguan = Rp20.000 + 3 Legendary crate, bulanan = Rp100.000 + 5 Legendary + 3 Pet crate; cooldown berbagi lastweekly/lastmonthly dengan .weekly/.monthly.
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

const DAY = 24 * 60 * 60 * 1000
function left(ms) {
  const m = Math.ceil(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const mm = m % 60
  return [d && `${d} hari`, h && `${h} jam`, (mm || (!d && !h)) && `${mm} menit`].filter(Boolean).join(' ')
}
let handler = async (m, { command, usedPrefix }) => {
  const _ALIASMAP = { 'bul': 'bulanan', 'ming': 'mingguan' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const u = global.db.data.users[m.sender]
  const monthly = command === 'bulanan'
  const key = monthly ? 'lastmonthly' : 'lastweekly'
  const cd = monthly ? 30 * DAY : 7 * DAY
  const wait = (u[key] || 0) + cd - Date.now()
  if (wait > 0) return m.reply(`Hadiah ${monthly ? 'bulanan' : 'mingguan'} sudah diambil. Coba lagi dalam ${left(wait)}.`)
  u[key] = Date.now()
  if (monthly) {
    u.money += 100000; u.legendary += 5; u.pet += 3
    await m.reply(`🎁 *HADIAH BULANAN*\n\n▬ *Money:* +${rp(100000)}\n▬ *Legendary crate:* +5\n▬ *Pet crate:* +3`)
  } else {
    u.money += 20000; u.legendary += 3
    await m.reply(`🎁 *HADIAH MINGGUAN*\n\n▬ *Money:* +${rp(20000)}\n▬ *Legendary crate:* +3`)
  }
}
handler.help = ['mingguan', 'bulanan']
handler.tags = ['game']
handler.command = /^(bulanan|mingguan|bul|ming)$/i
module.exports = handler
