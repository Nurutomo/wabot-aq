// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md. */
// Jangan buly saya om saya cuma bercanda:)


let handler = async (m, { conn, text }) => {
  conn.reply(m.chat, `
*\`Pertanyaan & Jawaban\`*\n\n✿ Pertanyaan : ${m.text}
✿ Jawaban : ${pickRandom(['Iya','Sudah pasti','Sudah pasti bisa','Tidak','Tentu tidak','Sudah pasti tidak'])}
`.trim(), m)
}
handler.help = ['benarkah'].map(v => v + ' <text>')
handler.tags = ['fun']
handler.command = /^benarkah|^bena$/i
handler.owner = false

module.exports = handler
function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}

