let handler = async (m, { conn, text, participants }) => {
  const daftar = (text || '').trim()
  if (!daftar) return m.reply('Contoh: .oadd 6281111111111,6282222222222')
  // [Audit 2026-12-05] groupAdd/isOnWhatsApp/sendGroupV4Invite (Baileys 3)
  // tidak ada di LegacyClient; pakai API Baileys 7 di socket mentah.
  const raw = conn.sock || conn
  if (typeof raw.groupParticipantsUpdate !== 'function') throw 'Fitur ini butuh klien Baileys 7 (groupParticipantsUpdate tidak tersedia).'
  const sudah = (participants || []).map(u => String(u.jid || u.id || '').split('@')[0])
  const users = [...new Set(daftar.split(',').map(v => v.replace(/[^0-9]/g, '')).filter(v => v.length > 4 && v.length < 20 && !sudah.includes(v)))]
  if (!users.length) return m.reply('Tidak ada nomor baru yang bisa ditambahkan.')
  const res = await raw.groupParticipantsUpdate(m.chat, users.map(v => v + '@s.whatsapp.net'), 'add')
  const gagal = (res || []).filter(x => x && x.status && x.status !== '200').length
  m.reply(`Selesai menambahkan ${users.length - gagal} dari ${users.length} nomor.` + (gagal ? ` ${gagal} gagal (mungkin privasi/undangan).` : ''))
}
handler.help = ['add', '+'].map(v => 'o' + v + ' @user')
handler.tags = ['owner']
handler.command = /^(oadd|o\+)$/i
handler.owner = true
handler.mods = false
handler.premium = false
handler.group = true
handler.private = false

handler.admin = false
handler.botAdmin = true

handler.fail = null

module.exports = handler
