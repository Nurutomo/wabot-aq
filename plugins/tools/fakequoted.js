// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/fakequoted.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. Demo: mengirim 13 pesan contoh yang masing-masing
// mengutip (quotedMessage) sebuah pesan palsu dari 0@s.whatsapp.net (teks, extended, link preview,
// kontak, lokasi, live location, polling, order, button, list, forward, view once, newsletter).
// Logika & isi contoh dipertahankan verbatim; hanya sock.sendMessage -> conn.sendMessage.
// Command dipertahankan: fakeall, fakequoted, fakes.
let handler = async (m, { conn }) => {
  const jid = m.chat
  const target = '0@s.whatsapp.net'
  const baseKey = { fromMe: false, participant: target, remoteJid: jid }
  const fakeText = { key: baseKey, message: { conversation: 'Fake teks' } }
  const fakeExtended = { key: baseKey, message: { extendedTextMessage: { text: 'Fake extended text', contextInfo: { mentionedJid: [target] } } } }
  const fakeExternal = { key: baseKey, message: { extendedTextMessage: { text: 'Fake link preview', contextInfo: {} } } }
  const fakeContact = { key: baseKey, message: { contactMessage: { displayName: 'Fake Contact', vcard: 'BEGIN:VCARD\nVERSION:3.0\nFN:Fake Contact\nTEL;type=CELL:123456789\nEND:VCARD' } } }
  const fakeLocation = { key: baseKey, message: { locationMessage: { degreesLatitude: -6.2, degreesLongitude: 106.8 } } }
  const fakeLiveLocation = { key: baseKey, message: { liveLocationMessage: { degreesLatitude: -6.2, degreesLongitude: 106.8, caption: 'Live Location' } } }
  const fakePoll = { key: baseKey, message: { pollCreationMessage: { name: 'Polling palsu', options: [{ optionName: 'Ya' }, { optionName: 'Tidak' }], selectableOptionsCount: 1 } } }
  const fakeOrder = { key: baseKey, message: { orderMessage: { itemCount: 1, status: 1, surface: 1, message: 'Order palsu', orderTitle: 'Fake Order' } } }
  const fakeButton = { key: baseKey, message: { buttonsResponseMessage: { selectedButtonId: 'fake_id', selectedDisplayText: 'Klik saya', type: 1 } } }
  const fakeList = { key: baseKey, message: { listResponseMessage: { title: 'Menu Fake', singleSelectReply: { selectedRowId: 'row1' } } } }
  const fakeForward = { key: baseKey, message: { extendedTextMessage: { text: 'Pesan forward', contextInfo: { isForwarded: true, forwardingScore: 999 } } } }
  const fakeViewOnce = { key: baseKey, message: { viewOnceMessage: { message: { conversation: 'Pesan sekali lihat' } } } }
  const fakeNewsletter = { key: baseKey, message: { extendedTextMessage: { text: 'Fake channel message', contextInfo: { forwardedNewsletterMessageInfo: { newsletterJid: '120363xxx@newsletter', serverMessageId: 1, newsletterName: 'Fake Channel' } } } } }
  const allFake = [fakeText, fakeExtended, fakeExternal, fakeContact, fakeLocation, fakeLiveLocation, fakePoll, fakeOrder, fakeButton, fakeList, fakeForward, fakeViewOnce, fakeNewsletter]
  for (const fake of allFake) {
    await conn.sendMessage(jid, {
      text: 'Contoh fakequoted',
      contextInfo: { quotedMessage: fake.message, participant: fake.key.participant }
    })
  }
}
handler.help = ['fakeall']
handler.tags = ['tools']
handler.command = /^(fakeall|fakequoted|fakes|fkl|fkqt)$/i

module.exports = handler
