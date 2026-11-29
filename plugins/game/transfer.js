// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/transfer.js
// Perubahan: lib/game.js + lib/store.js + lib/utils.js sumber tidak ada di target; helper (rp/rand/pick/parseAmount/duration) di-port inline, storage memakai global.db.data. Hanya alias tf yang dipasang (plugins/rpg/transfer.js target sudah memakai command transfer). Target diambil dari mention/reply/nomor seperti pola plugins/rpg/transfer.js target.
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

let handler = async (m, { args, usedPrefix }) => {
  const amount = parseAmount(args[args.length - 1], 0)
  const target = resolveTarget(m, args.slice(0, -1))
  if (!target || !amount) return m.reply(`Tag atau reply member, lalu isi jumlah.\nContoh: ${usedPrefix}tf @user 5000`)
  if (target === m.sender) return m.reply('Tidak bisa transfer ke diri sendiri.')
  const me = global.db.data.users[m.sender]
  if (amount > me.money) return m.reply(`Money kamu tidak cukup. Money: ${rp(me.money)}`)
  const to = ensureUser(target)
  me.money -= amount
  to.money += amount
  await m.reply(`Transfer ${rp(amount)} ke @${userOf(target)} berhasil.\nSisa money: ${rp(me.money)}`, m.chat, { mentions: [target] })
}
handler.help = ['tf']
handler.tags = ['game']
handler.command = /^tf$/i
module.exports = handler
