let handler = async (m, { conn, args, usedPrefix }) => {
  // [Audit 2026-12-05] LegacyClient tidak punya revokeInvite; pakai socket Baileys 7.
  const raw = conn.sock || conn
  if (typeof raw.groupRevokeInvite !== 'function') throw 'Fitur ini butuh klien Baileys 7 (groupRevokeInvite tidak tersedia).'
  let res = await raw.groupRevokeInvite(m.chat)
  m.reply('Link Group Berhasil Direset!\n\nLink Baru:\nhttps://chat.whatsapp.com/' + res.code)
}
handler.help = ['revoke']
handler.tags = ['group']
handler.command = /^re(voke|new)(invite|link)?$|^rev$|^revo$|^ren$|^rene$/i
handler.group = true

handler.admin = true
handler.botAdmin = true

module.exports = handler
