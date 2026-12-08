// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 13 Batch D 2026-11-29] Adaptasi RTXZY-MD plugins/tools-mycontact.js — alias me/save dicopot (bentrok plugins/xp/my.js & plugins/tools/contact.js); m.name (tidak ada di smsg) -> m.pushName; sendMessage 2-arg (teks kosong) -> 3-arg {quoted:m}. awesome-phonenumber sudah terpasang di target.
const PhoneNumber = require('awesome-phonenumber')
let handler  = async (m, { conn, text }) => {
  var name
  if (text) name = text
  else name = m.pushName || 'Pengguna'
	var number = m.sender.split('@')[0]
	let vcard = `
BEGIN:VCARD
VERSION:3.0
FN:${name.replace(/\n/g, '\\n')}
TEL;type=CELL;type=VOICE;waid=${number}:${PhoneNumber('+' + number).getNumber('international')}
END:VCARD`
   await conn.sendMessage(m.chat, {
            contacts: {
                displayName: name,
                contacts: [{ vcard }]
            }
        }, { quoted: m })

}
handler.help = ['mycontact']
handler.tags = ['tools']
handler.command = /^(saveme|mycontact)$|^myc$/i
handler.group = true
handler.limit = true
handler.fail = null
module.exports = handler
