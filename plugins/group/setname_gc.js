let handler = async (m, { conn, args }) => {
  let teks = (args || []).join(' ').trim()
  if (!teks) return m.reply('Contoh: .setname nama grup yang baru')
  // [Audit 2026-12-05] LegacyClient tidak punya groupUpdateSubject; pakai socket.
  const raw = conn.sock || conn
  if (typeof raw.groupUpdateSubject !== 'function') throw 'Fitur ini butuh klien Baileys 7 (groupUpdateSubject tidak tersedia).'
  await raw.groupUpdateSubject(m.chat, teks)
  m.reply('Sukses mengganti nama group')
}

handler.help = ['Setname <text>']
handler.tags = ['group']
handler.command = /^setname$|^setn$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = true
handler.private = false
handler.register = false
handler.admin = true
handler.botAdmin = true

module.exports = handler