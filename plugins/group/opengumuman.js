let handler = async (m, { conn, text, participants }) => {
  let users = (participants || []).map(u => u.jid)
  let q = m.quoted ? m.quoted : m
  let body = text || q.text || ''
  if (!body) return m.reply('Contoh: .opengumuman [teks]')
  // [Audit 2026-12-05] cMod/prepareMessageFromContent tidak ada di Baileys 7.
  await conn.sendMessage(m.chat, { text: body, mentions: users }, { quoted: m })
}
handler.help = ['pengumuman', 'announce', 'hidetag'].map(v => 'o' + v + ' [teks]')
handler.tags = ['group']
handler.command = /^o(pengumuman|announce|hiddentag|hidetag)$|^pn$|^oa$|^ohi$|^ohid$/i

handler.owner = true
handler.group = true

module.exports = handler
