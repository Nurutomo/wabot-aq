// Adaptasi Stage 8 Batch A dari ShiraoriBOT-V3 plugins/my.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Perubahan dari sumber:
// - require ../lib/resolveTarget + ../lib/jidUtils (butuh shiraori-baileys +
//   lidMap, tidak ada di target) DIBUANG; resolveTarget + getDbUser di-inline
//   minimal mengikuti konvensi target (DB key = JID penuh, fallback nomor).
// - Alias 'profile' DIBUANG: sudah dipakai plugins/rpg/profile.js target.
//   Dipasang: my | me | profil.
// - Caption sumber TIDAK menampilkan money/bank/limit padahal sudah dihitung;
//   ditambahkan 3 baris itu (💰 Money, 🏦 Bank, 🎫 Limit) agar .my tidak kalah
//   informatif dari .profile.
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'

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

let handler = async (m, { conn, args }) => {
  const who = resolveTarget(m, args || [])
  const user = getDbUser(who)
  if (!user) return m.reply('❌ Data user tidak ditemukan!')

  const num = numOf(who)
  const premNums = (global.prems || []).map((v) => String(v).replace(/[^0-9]/g, ''))
  const isPrem = user.premium === true || premNums.includes(num)

  const name = user.name || (conn.getName ? conn.getName(who) : '') || 'Unknown'
  const limit = user.limit ?? 10
  const money = Number(user.money || 0).toLocaleString('id-ID')
  const exp = Number(user.exp || 0).toLocaleString('id-ID')
  const level = user.level || 0
  const role = user.role || 'Beginner'
  const bank = Number(user.bank || 0).toLocaleString('id-ID')

  const caption =
    `╭──❑ 「 PROFILE 」 ❑───\n` +
    `│ 👤 Nama   : ${name}\n` +
    `│ 📈 Exp    : ${exp}\n` +
    `│ ⭐ Level  : ${level}\n` +
    `│ 🏅 Role   : ${role}\n` +
    `│ 💰 Money  : ${money}\n` +
    `│ 🏦 Bank   : ${bank}\n` +
    `│ 🎫 Limit  : ${limit}\n` +
    `│ 💎 Status : ${isPrem ? '✨ Premium' : '🆓 Free'}\n` +
    `╰❑`

  return conn.sendMessage(m.chat, { text: caption }, { quoted: m })
}

handler.help = ['my', 'my @user', 'my 6281xxxx']
handler.tags = ['xp']
handler.command = /^(my|me|profil)$/i
handler.exp = 0

module.exports = handler
