// Stage 5 Batch C #106 — demote admin oleh owner (adaptasi games-wabot odemote.js, GPL-3.0-or-later)
// Perubahan dari sumber: cerminan plugins/group/odemote.js target (conn.groupDemoteAdmin
// sudah dipakai target) tapi gate rowner + tanpa syarat admin grup — owner bisa
// demote walau bukan admin grup. Target sudah punya demote admin-only di
// plugins/group/odemote.js (command demote/member); command odemote/omember/ov
// di sini tidak bentrok dengan itu.
let handler = async (m, { conn, participants }) => {
  let members = (participants || []).filter(member => member.isAdmin).map(member => member.jid)
  let users = (m.mentionedJid || []).filter(user => members.includes(user))
  if (!users.length) throw 'Tag admin yang mau di-demote'
  for (let user of users) await conn.groupDemoteAdmin(m.chat, [user])
  m.reply(`Berhasil demote ${users.length} admin`)
}
handler.help = ['demote', 'member', 'v'].map(v => 'o' + v + ' @user')
handler.tags = ['owner']
handler.command = /^(odemote|omember|ov|ode|ome)$/i
handler.rowner = true
handler.group = true
handler.botAdmin = true

module.exports = handler
