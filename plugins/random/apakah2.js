let handler = async (m, { command, text }) => {
  m.reply(`
*Pertanyaan:* ${command} ${text}
*Jawaban:* ${pickRandom(['Ya', 'Mungkin iya', 'Mungkin', 'Mungkin tidak', 'Tidak', 'Tidak mungkin'])}
`.trim())
}
// [Audit bentrok 2026-12-04] 'apakah' milik plugins/fun/apakah.js (jawaban lebih banyak).
handler.help = ['apakah2 <pertanyaan>']
handler.tags = ['kerang']
handler.command = /^(apakah2)$/i

module.exports = handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}