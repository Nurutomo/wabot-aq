let handler = async (m, { conn, participants }) => {
  let members = participants.filter(member => member.isAdmin).map(member => member.jid)
  let users = m.mentionedJid.filter(user => members.includes(user))
  for (let user of users) await conn.groupDemoteAdmin(m.chat, [user]).catch(console.log)
}
// [Audit bentrok 2026-12-04] Nonaktif: logikanya identik dengan plugins/group/demote.js
// (plus flag owner) dan versi owner-only sudah ada di plugins/owner/odemote.js (.odemote).
handler.help = ['demote @user']
handler.tags = ['admin']

handler.command = /^(demote|member|↓)$/i
handler.disabled = true // duplikat group/demote.js + owner/odemote.js

handler.owner = true
handler.group = true

handler.admin = true
handler.botAdmin = true

module.exports = handler
