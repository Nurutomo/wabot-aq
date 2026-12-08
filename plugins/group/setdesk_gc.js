let handler = async (m, { conn, args }) => {
  let teks = (args || []).join(' ').trim()
  if (!teks) return m.reply('Contoh: .setdesk deskripsi grup yang baru')
  // [Audit 2026-12-05] LegacyClient tidak punya groupUpdateDescription; pakai socket.
  const raw = conn.sock || conn
  if (typeof raw.groupUpdateDescription !== 'function') throw 'Fitur ini butuh klien Baileys 7 (groupUpdateDescription tidak tersedia).'
  await raw.groupUpdateDescription(m.chat, teks)
  m.reply('Sukses mengganti deskripsi group')
}

handler.help = ['Setdesk <text>']
handler.tags = ['group']
handler.command = /^setdesk$|^set$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = true
handler.private = false
handler.register = false
handler.admin = true
handler.botAdmin = true

module.exports = handler