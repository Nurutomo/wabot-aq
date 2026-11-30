// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - m.text (teks pesan penuh, termasuk command) -> teks argumen ctx / quoted.text.
let handler = async (m, { command, text }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'decr': 'decrypt', 'encr': 'encrypt' };
  command = _ALIASMAP[command] || command;
  let txt = (m.quoted && m.quoted.text) || text || ''
  if (!txt) return m.reply('Contoh: .encrypt <teks> atau .decrypt <base64>')
  if (/^encrypt$/i.test(command)) {
  m.reply(Buffer.from(txt, 'utf-8').toString('base64'))
  }
  if (/^decrypt$/i.test(command)) {
  	m.reply(Buffer.from(txt, 'base64').toString('utf-8'))
}
}
handler.help = ['encrypt', 'decrypt']
handler.tags = ['tools']
handler.command = /^(encrypt|decrypt)$|^encr$|^decr$/i

module.exports = handler
