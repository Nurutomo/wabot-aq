// Diadaptasi dari xorizn-bot src/plugins/fun/jokes.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 10 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target (CJS, handler(m)); helper pick di-inline
// (lib/game sumber tidak ada di target). Bank jokes (12) dibawa verbatim.
// Command 'jokes' dilepas — dipakai dadjoke.js (pulse) di batch yang sama; dipertahankan: receh, lawak.
function pick(list) { return list[Math.floor(Math.random() * list.length)] }
const LIST = [
  ["Kenapa programmer suka gelap?", "Karena light attracts bugs."],
  ["Kenapa komputer nggak pernah kedinginan?", "Karena punya banyak Windows... tapi sering hang."],
  ["Ikan apa yang nggak bisa berenang?", "Ikan di dalam kaleng."],
  ["Kenapa kalender nggak pernah sepi?", "Karena tanggalnya banyak yang ngajak kencan."],
  ["Kenapa ayam menyeberang jalan?", "Karena ada yang jualan di seberang."],
  ["Buah apa yang paling jujur?", "Semangka, karena isinya kelihatan semua."],
  ["Kenapa kopi nggak pernah dapat juara?", "Karena selalu diseruput di babak awal."],
  ["Kenapa sepeda nggak bisa berdiri sendiri?", "Karena dua-tired (too tired)."],
  ["Apa bedanya jomblo dan WiFi gratis?", "Sama-sama banyak yang mau, tapi sering nggak ada yang bertahan."],
  ["Kenapa uang receh suka bunyi?", "Karena nggak mau diremehkan."],
  ["Hewan apa yang paling disiplin?", "Semut, jalannya selalu baris."],
  ["Kenapa pensil lebih pintar dari bolpen?", "Karena bisa dihapus kesalahannya."],
]

let handler = async (m) => {
  const [q, a] = pick(LIST)
  await m.reply(`😆 *JOKES RECEH*\n\n${q}\n\n➡️ ${a}`)
}
handler.help = ['receh', 'lawak']
handler.tags = ['fun']
handler.command = /^(receh|lawak)$/i

module.exports = handler
