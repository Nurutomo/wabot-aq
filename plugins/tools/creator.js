const { MessageType } = require('../../lib/wa/message-type')
let theme = require('../../lib/theme')

// .owner / .creator / .cre — kirim kontak owner (dari global.owner).
// Perbaikan: versi lama mengirim { displayName, contacts: list } dengan tipe
// mentah 'contactsArrayMessage'. buildContent() (lib/wa/content.js) tidak
// mengenal tipe itu, jadi konten diteruskan apa adanya; Baileys 7 lalu crash
// di generateWAMessageContent karena mengharapkan message.contacts.contacts
// ("Cannot read properties of undefined (reading 'length')").
// Cara benar lewat compat layer: tipe MessageType.contact + isi array
// { vcard, displayName } — toContacts() membentuk { contacts: { displayName,
// contacts: [...] } } persis seperti yang Baileys harapkan.
let handler = async function (m, { conn }) {
  const raw = (global.owner && global.owner.length ? global.owner : [])
  // Hanya nomor valid (digit saja, 8-15 digit); abaikan placeholder template
  // seperti 628xxxxxxxxxx dan nilai kosong. Tanpa owner valid, beri tahu user.
  const numbers = raw.map(v => String(v).replace(/[^0-9]/g, '')).filter(v => v.length >= 8 && v.length <= 15)
  if (!numbers.length) return m.reply(theme.error('Owner belum dikonfigurasi. Isi global.owner di config.js.'))
  const list = numbers.map(v => {
    const jid = v + '@s.whatsapp.net'
    const name = (db.data.users[jid] && db.data.users[jid].name) || 'Owner'
    return {
      displayName: name,
      vcard: `BEGIN:VCARD\nVERSION:3.0\nN:;${name};;;\nFN:${name}\nitem1.TEL;waid=${v}:${v}\nitem1.X-ABLabel:Ponsel\nEND:VCARD`
    }
  })
  // Teks bertema dikirim sebagai pesan terpisah SEBELUM kontak, supaya
  // pengiriman kontak di bawah ini tetap persis seperti semula (tipe
  // MessageType.contact + array { vcard, displayName } tidak diubah).
  await m.reply(theme.box('OWNER', ['Hubungi owner bot di bawah ini 🥀']))
  await conn.sendMessage(m.chat, list, MessageType.contact, { quoted: m })
}
handler.help = ['owner', 'creator']
handler.tags = ['info']
handler.command = /^(owner|creator|cre)$/i

module.exports = handler
