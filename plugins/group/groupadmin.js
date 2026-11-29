// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/groupadmin.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: flag grup disimpan di global.db.data.chats[].groupAdmin (bukan DB
// sumber); penegakan lewat handler.before di file ini — target tidak punya gate
// seperti ini sebelumnya. Saat aktif, hanya admin grup + owner yang bisa memakai
// command bot di grup itu; percobaan command oleh member biasa diblokir sebelum
// dieksekusi (pola handler.before seperti _antilink.js).
let handler = async (m, { args, usedPrefix }) => {
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  let current = !!chat.groupAdmin
  let cmd = (args[0] || '').toLowerCase()
  if (!cmd) {
    return m.reply(`🔒 *GROUPADMIN*\n\n> Status: ${current ? '✅ Aktif' : '❌ Nonaktif'}\n\n*Akses saat aktif:*\n✔️ Admin grup\n✔️ Owner bot\n❌ Member biasa\n\n*Gunakan:*\n> ${usedPrefix}groupadmin on\n> ${usedPrefix}groupadmin off`)
  }
  if (cmd === 'on') {
    if (current) return m.reply('⚠️ Sudah aktif.')
    chat.groupAdmin = true
    return m.reply('🔒 *GROUPADMIN AKTIF*\n\n✅ Admin grup\n✅ Owner bot\n❌ Member biasa')
  }
  if (cmd === 'off') {
    if (!current) return m.reply('⚠️ Sudah nonaktif.')
    chat.groupAdmin = false
    return m.reply('🔓 *GROUPADMIN NONAKTIF*\n\n> Semua member bisa pakai bot')
  }
  return m.reply(`Gunakan: ${usedPrefix}groupadmin on / off`)
}
handler.before = async function (m, { match, isAdmin, isOwner, isROwner }) {
  if (!m.isGroup) return false
  if (!match || !match[0]) return false // bukan percobaan command (tidak ada prefix yang cocok)
  if (isAdmin || isOwner || isROwner) return false
  let chat = global.db.data.chats[m.chat]
  if (!chat || !chat.groupAdmin) return false
  return true // blokir command ini untuk member biasa
}
handler.help = ['groupadmin on/off']
handler.tags = ['group']
handler.command = /^(groupadmin|gadmin|adminlock|onlygroupadmin|gr|adm|onl)$/i
handler.group = true
handler.admin = true

module.exports = handler
