const { MessageType } = require('../../lib/wa/message-type')

// .owner / .creator / .cre — kirim kontak owner (Muhammad 6287761341189).
// Perbaikan: versi lama mengirim { displayName, contacts: list } dengan tipe
// mentah 'contactsArrayMessage'. buildContent() (lib/wa/content.js) tidak
// mengenal tipe itu, jadi konten diteruskan apa adanya; Baileys 7 lalu crash
// di generateWAMessageContent karena mengharapkan message.contacts.contacts
// ("Cannot read properties of undefined (reading 'length')").
// Cara benar lewat compat layer: tipe MessageType.contact + isi array
// { vcard, displayName } — toContacts() membentuk { contacts: { displayName,
// contacts: [...] } } persis seperti yang Baileys harapkan.
let handler = async function (m, { conn }) {
  const numbers = (global.owner && global.owner.length ? global.owner : ['6287761341189'])
  const list = numbers.map(v => {
    const jid = v + '@s.whatsapp.net'
    const name = (db.data.users[jid] && db.data.users[jid].name) || 'v1.zexs.my.id'
    return {
      displayName: name,
      vcard: `BEGIN:VCARD\nVERSION:3.0\nN:;${name};;;\nFN:${name}\nitem1.TEL;waid=${v}:${v}\nitem1.X-ABLabel:Ponsel\nEND:VCARD`
    }
  })
  await conn.sendMessage(m.chat, list, MessageType.contact, { quoted: m })
}
handler.help = ['owner', 'creator']
handler.tags = ['info']
handler.command = /^(owner|creator|cre)$/i

module.exports = handler
