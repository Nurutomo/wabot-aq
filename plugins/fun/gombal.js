// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/fun/gombal.js -> plugins/fun/gombal.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/plugins/fun/gombal.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Ditulis ulang sebagai handler ESM standar: `pick` dari lib/game xorizn
//   tidak ada di lib/game.js target -> pick inline.
// - Command 'gombal' DIPANGKAS (dipakai quotesgombal.js batch ini).
//   Tersisa: .gombalan.
const LIST = [
  'Kamu tahu bedanya kamu sama kalender? Kalender bikin aku ingat tanggal, kamu bikin aku lupa waktu.',
  'Kamu itu kayak WiFi: dekat kamu, sinyal hatiku selalu penuh.',
  'Cuaca hari ini mendung ya? Soalnya senyummu terlalu terang sampai mataharinya minder.',
  'Kamu pasti capek ya? Soalnya dari tadi kamu lari-lari di pikiranku.',
  'Aku bukan fotografer, tapi aku bisa membayangkan kita berdua dalam satu frame.',
  'Kalau kamu jadi password, pasti aku susah lupa. Soalnya sudah kuhafal di luar kepala.',
  'Kamu tahu nggak bedanya kamu sama kopi? Kopi bikin melek, kamu bikin aku semangat melek terus.',
  'Aku suka matematika, tapi lebih suka kamu. Soalnya kamu satu-satunya yang nggak bikin pusing.',
  'Baterai HP-ku boleh habis, tapi semangatku buat chat kamu nggak pernah low.',
  'Kamu itu kayak buku favorit: sudah berkali-kali dibaca tapi nggak pernah bosan.'
]

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

let handler = async (m) => {
  await m.reply(`💘 *GOMBAL*\n\n${pick(LIST)}`)
}

handler.help = ['gombalan']
handler.tags = ['fun']
handler.command = ['gombalan', 'gmb']

module.exports = handler;
