// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
let handler = async (m, { conn, participants, text }) => {
  if (!m.isGroup) throw '…ini bukan grup.'

  let admins = participants
    .filter(v => v.admin)
    .map(v => v.id)

  if (!admins.length) throw '…adminnya hilang? aneh.'

  let alasan = text ? `\n\nalasan: ${text}` : ''

  let teks = `🎸 *tag admin dulu deh...*\n\n`
  teks += admins.map(v => `@${v.split('@')[0]}`).join('\n')
  teks += `${alasan}\n\n_...cepet respon ya._`

  await conn.sendMessage(m.chat, {
    text: teks,
    mentions: admins
  }, { quoted: m })
}

handler.help = ['tagadmin']
handler.tags = ['group']
handler.command = /^tagadmin$|^taga$/i
handler.group = true

module.exports = handler