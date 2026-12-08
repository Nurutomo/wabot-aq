let handler = async (m, { command, text }) => {
  let ter = command[1].toLowerCase()
  let txt = m.quoted ? m.quoted.text ? m.quoted.text : text ? text : m.text : text ? text : m.text
  await m.reply(txt.replace(/[aiueo]/g, ter).replace(/[AIUEO]/g, ter.toUpperCase()))
}
// [Audit bentrok 2026-12-04] 'halah'/'hilih' milik plugins/fun/halah.js (pemetaan kata lebih kaya).
handler.help = [...'eou'].map(v => `h${v}l${v}h <teks>`)
handler.tags = ['tools']
// [Audit bentrok 2026-12-04] dijangkarkan dan a/i dilepas (milik fun/halah.js).
handler.command = /^h([eou])l\1h$/i

module.exports = handler
