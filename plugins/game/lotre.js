// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/lotre.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data. Store JSON sumber (database/lotre.json) diganti global.db.data.lotre agar ikut tersimpan lowdb target.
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


// Rekor user target dibuat handler.js untuk pengirim; untuk target lain (transfer/rob/dll) buat bila belum ada.
function ensureUser(jid) {
  const users = global.db.data.users
  if (!users[jid]) {
    users[jid] = { exp: 0, limit: 10, lastclaim: 0, registered: false, name: '', age: -1, regTime: -1, afk: -1, afkReason: '', banned: false, pc: 0, level: 0, role: 'Beginner', autolevelup: false, money: 0, healt: 100, potion: 0, diamond: 0, common: 0, uncommon: 0, mythic: 0, legendary: 0, pet: 0, sampah: 0, armor: 0, kucing: 0, kuda: 0, rubah: 0, anakkucing: 0, anakkuda: 0, anakrubah: 0, makananpet: 0, kucinglastclaim: 0, kudalastclaim: 0, rubahlastclaim: 0, lastadventure: 0, lastweekly: 0, lastmonthly: 0, warn: 0 }
  }
  return users[jid]
}
function resolveTarget(m, args) {
  if (m.mentionedJid && m.mentionedJid[0]) return m.mentionedJid[0]
  if (m.quoted && m.quoted.sender) return m.quoted.sender
  for (const a of args || []) {
    const n = String(a).replace(/[^0-9]/g, '')
    if (n.length >= 8 && n.length <= 15) return n + '@s.whatsapp.net'
  }
  return null
}

const PRICE = 5000
function getStore() {
  if (!global.db.data.lotre) global.db.data.lotre = { pot: 0, round: 1, ends: 0, tickets: {} }
  return global.db.data.lotre
}
function draw() {
  const s = getStore()
  const all = Object.entries(s.tickets).flatMap(([id, n]) => Array(n).fill(id))
  let res = null
  if (all.length) {
    const winner = all[rand(0, all.length - 1)]
    const u = ensureUser(winner + '@s.whatsapp.net')
    u.money += s.pot
    res = { winner, pot: s.pot, round: s.round }
  }
  s.round++; s.pot = 0; s.tickets = {}; s.ends = Date.now() + 24 * 3600e3
  return res
}
let handler = async (m, { conn, args, usedPrefix }) => {
  const s = getStore()
  if (!s.ends) s.ends = Date.now() + 24 * 3600e3
  let last = null
  if (Date.now() > s.ends) last = draw()
  const me = userOf(m.sender)
  const sub = (args[0] || 'info').toLowerCase()
  const pre = last ? `🏁 *Ronde #${last.round} selesai!* Pemenang: @${last.winner} meraih ${rp(last.pot)}\n\n` : ''
  const mentions = last ? [last.winner + '@s.whatsapp.net'] : []
  if (sub === 'beli' || sub === 'buy') {
    const n = Math.max(1, Math.min(100, parseInt(args[1], 10) || 1))
    const u = global.db.data.users[m.sender]
    if (u.money < n * PRICE) return m.reply(`Uangmu kurang. ${n} tiket = ${rp(n * PRICE)}.`)
    u.money -= n * PRICE; s.pot += n * PRICE; s.tickets[me] = (s.tickets[me] || 0) + n
    return m.reply(`${pre}🎟️ Kamu membeli *${n}* tiket (${rp(n * PRICE)}).\n▬ *Tiketmu:* ${s.tickets[me]}\n▬ *Jackpot:* ${rp(s.pot)}`, m.chat, { mentions })
  }
  const total = Object.values(s.tickets).reduce((a, b) => a + b, 0)
  const mine = s.tickets[me] || 0
  await m.reply(`${pre}🎰 *LOTRE ronde #${s.round}*\n\n▬ *Jackpot:* ${rp(s.pot)}\n▬ *Tiket terjual:* ${total}\n▬ *Tiketmu:* ${mine}${total ? ` (peluang ${((mine / total) * 100).toFixed(1)}%)` : ''}\n▬ *Undian dalam:* ${duration(Math.max(0, s.ends - Date.now()))}\n▬ *Harga:* ${rp(PRICE)} / tiket\n\n💡 ${usedPrefix}lotre beli 3`, m.chat, { mentions })
}
handler.help = ['lotre']
handler.tags = ['game']
handler.command = /^(lotre|lottery|undian|lo)$/i
module.exports = handler
