// Satu plugin profile: gabungan plugins/rpg/profile.js + plugins/xp/my.js
// (2026-11-30). Perintah: .profile/.prof/.profil/.my/.me (+ alias games-wabot
// .propile/.propil). Tampilan ikut games-wabot (foto profil + caption, Name /
// Number / Link, readMore + ajakan cek .inv) — backend tetap wabot (lowdb
// database.json, levelling, theme Higanbana). Alias .pp TIDAK dipakai:
// sudah dimiliki plugins/group/getpp.js (.getpp/.pp/.fotoprofil).
// Perbaikan bug: conn.getStatus tidak ada di LegacyClient — pakai
// conn.sock.fetchStatus (Baileys 7) dengan fallback kosong.
'use strict'

let PhoneNumber = require('awesome-phonenumber')
let levelling = require('../../lib/levelling')
let theme = require('../../lib/theme')

const more = String.fromCharCode(8206)
const readMore = more.repeat(4001)

function numOf(jid) { return String(jid || '').split('@')[0].split(':')[0] }

// Lookup user target: key JID penuh dulu, lalu varian nomor.
function getDbUser(jid) {
  const users = global.db.data.users || {}
  if (users[jid]) return users[jid]
  const num = numOf(jid)
  if (users[num]) return users[num]
  if (users[num + '@s.whatsapp.net']) return users[num + '@s.whatsapp.net']
  for (const key of Object.keys(users)) {
    if (numOf(key) === num) return users[key]
  }
  return null
}

function resolveTarget(m, args) {
  if (m.mentionedJid && m.mentionedJid[0]) return m.mentionedJid[0]
  if (m.quoted && m.quoted.sender) return m.quoted.sender
  for (const a of args || []) {
    const n = String(a).replace(/[^0-9]/g, '')
    if (n.length >= 8 && n.length <= 15) return n + '@s.whatsapp.net'
  }
  return m.sender
}

function intlNumber(num) {
  try {
    const n = PhoneNumber('+' + num).getNumber('international')
    return n || ('+' + num)
  } catch (e) { return '+' + num }
}

// About WhatsApp (status) — Baileys 7: sock.fetchStatus. LegacyClient tidak
// punya getStatus, jadi pakai conn.sock. Gagal = string kosong (tidak fatal).
async function getAbout(conn, who) {
  try {
    if (conn && conn.sock && typeof conn.sock.fetchStatus === 'function') {
      const res = await conn.sock.fetchStatus(who)
      return (res && res.status) || ''
    }
  } catch (e) {}
  return ''
}

let handler = async (m, { conn, args, usedPrefix }) => {
  const who = resolveTarget(m, args || [])
  const user = getDbUser(who)
  if (!user) return m.reply(theme.error('Data user tidak ditemukan!'))

  let pp = './src/avatar_contact.png'
  try {
    pp = await conn.getProfilePicture(who)
  } catch (e) {}

  const about = await getAbout(conn, who)
  const { name, limit, exp, lastclaim, registered, regTime, age, level, role, money, bank } = user
  const lvl = level || 0
  const { min, xp, max } = levelling.xpRange(lvl, global.multiplier)
  const username = (conn.getName ? conn.getName(who) : '') || name || 'Unknown'
  const math = max - xp
  const prem = (global.prems || []).includes(who.split('@')[0]) || user.premium === true
  const num = numOf(who)

  const str = '\n' +
    theme.header('PROFILE') + '\n' +
    theme.line(`👤 Nama   : ${username}${registered ? ' (' + name + ')' : ''} (@${num})`) + '\n' +
    theme.line(`📱 Number : ${intlNumber(num)}`) + '\n' +
    theme.line(`🔗 Link   : https://wa.me/${num}`) + '\n' +
    (about ? theme.line(`💬 About  : ${about}`) + '\n' : '') +
    (registered && age ? theme.line(`🎂 Age    : ${age}`) + '\n' : '') +
    theme.line(`📈 Exp    : TOTAL ${Number(exp || 0).toLocaleString('id-ID')} (${Number(exp || 0) - min} / ${xp}) [${math <= 0 ? `Ready to *${usedPrefix}levelup*` : `${math} XP left to levelup`}]`) + '\n' +
    theme.line(`⭐ Level  : ${lvl}`) + '\n' +
    theme.line(`🏅 Role   : ${role || 'Beginner'}`) + '\n' +
    theme.line(`💰 Money  : ${Number(money || 0).toLocaleString('id-ID')}`) + '\n' +
    theme.line(`🏦 Bank   : ${Number(bank || 0).toLocaleString('id-ID')}`) + '\n' +
    theme.line(`🎫 Limit  : ${limit ?? 10}`) + '\n' +
    theme.line(`📝 Registered : ${registered ? 'Yes (' + new Date(regTime) + ')' : 'No'}`) + '\n' +
    theme.line(`💎 Premium : ${prem ? 'Yes' : 'No'}`) + '\n' +
    (lastclaim > 0 ? theme.line(`🎁 Last Claim : ${new Date(lastclaim)}`) + '\n' : '') +
    theme.footer() + '\n' +
    theme.brandFooter() + '\n' +
    readMore + '\n\n*Mau nge check isi inventorymu? Ketik ' + usedPrefix + 'inv*'

  const mentionedJid = [who]
  return conn.sendFile(m.chat, pp, 'pp.jpg', str.trim(), m, false, { contextInfo: { mentionedJid } })
}

handler.help = ['profile [@user]', 'me', 'my [@user]']
handler.tags = ['rpg']
handler.command = /^(profile|prof|profil|my|me|propile|propil)$/i
handler.exp = 0

module.exports = handler
