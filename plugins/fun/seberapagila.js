// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
let handler = async (m, { text }) => {
  const nama = text || m.pushName || 'Kamu'
  const persen = Math.floor(Math.random() * 101)

  const komentar = [
    'Normal... kayak batu bata.',
    'Agak nyeleneh, tapi masih bisa diajak diskusi.',
    'Udah mulai ngaco, tolong dijaga.',
    'Wah ini sih gila bener, cocok masuk rumah tertawa.',
    'Level dewa... gila tapi keren.',
    'Gila banget, sampe bot aja pusing baca chat kamu.',
    'Kayaknya udah enggak bisa diselamatkan 😭',
    'Kamu waras, tapi cuma kalau tidur.',
    'Gila dalam diam... serem banget kamu.',
    'Gila bergaya profesional. Respect.'
  ]

  const kata = komentar[Math.floor(Math.random() * komentar.length)]

  m.reply(`*\`Tes Kegilaan Hari Ini\`*\n\n✿ Nama : ${nama}\n✿ Tingkat Gila : ${persen}%\n✿ Komentar : ${kata}`)
}

handler.help = ['seberapagila <nama opsional>']
handler.tags = ['fun']
handler.command = /^seberapagila$|^sebe$/i
handler.limit = false

module.exports = handler