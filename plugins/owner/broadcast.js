let handler  = async (m, { conn, text }) => {
  // [Audit 2026-12-05] serializeM/cMod (Baileys 3) tidak ada di LegacyClient.
  let teks = (text || (m.quoted && m.quoted.text) || '').trim()
  if (!teks) return m.reply('Contoh: .broadcast [teks] atau reply pesan yang mau disebar')
  let chats = conn.chats.all().filter(v => !v.read_only && v.jid && !v.archive).map(v => v.jid)
  conn.reply(m.chat, `_Mengirim pesan broadcast ke ${chats.length} chat_`, m)
  let gagal = 0
  for (let id of chats) {
    try { await conn.sendMessage(id, { text: teks }) }
    catch (_) { gagal++ }
  }
  m.reply(`Selesai Broadcast All Chat :)${gagal ? ` (${gagal} gagal)` : ''}`)
}
handler.help = ['broadcast','bc'].map(v => v + ' <teks>')
handler.tags = ['owner']
handler.command = /^(broadcast|bc|bro)$/i
handler.owner = true
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false

handler.fail = null

module.exports = handler

const more = String.fromCharCode(8206)
const readMore = more.repeat(4001)

const randomID = length => require('crypto').randomBytes(Math.ceil(length * .5)).toString('hex').slice(0, length)