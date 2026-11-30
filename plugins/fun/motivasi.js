// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/fun/motivasi.js -> plugins/fun/motivasi.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/plugins/fun/motivasi.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Ditulis ulang sebagai handler ESM standar: `pick` dari lib/game xorizn
//   tidak ada di lib/game.js target (hanya startGame dkk.) -> pick inline.
// - Command 'motivasi' DIPANGKAS (dipakai quotesmotivasi.js batch ini) dan
//   'quotes' DIPANGKAS (dipakai plugins/random/quotes.js lokal).
//   Tersisa: .semangat.
const LIST = [
  'Progres kecil setiap hari lebih baik daripada rencana besar yang tidak pernah dimulai.',
  'Kamu tidak harus hebat untuk memulai, tapi harus memulai untuk menjadi hebat.',
  'Capek itu wajar. Berhenti sebentar boleh, menyerah jangan.',
  'Kesalahan adalah bukti bahwa kamu sedang mencoba.',
  'Jangan bandingkan bab satu hidupmu dengan bab sepuluh hidup orang lain.',
  'Disiplin adalah jembatan antara tujuan dan hasil.',
  'Hari ini yang kamu lakukan adalah hadiah untuk dirimu di masa depan.',
  'Tidak ada jalan pintas yang sampai ke tempat yang layak dituju.',
  'Mulai dari mana kamu berada, pakai apa yang kamu punya, lakukan apa yang kamu bisa.',
  'Gagal sekali, belajar sekali. Gagal sepuluh kali, ahli sepuluh kali.',
  'Konsisten mengalahkan bakat saat bakat tidak konsisten.',
  'Tenang, tidak semua hal harus selesai hari ini.',
  'Sabar bukan berarti menunggu, tapi tetap berusaha sambil menunggu.',
  'Hal besar selalu dimulai dari langkah yang terasa sepele.',
  'Percaya prosesmu, hasilnya akan menyusul.'
]

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

let handler = async (m) => {
  await m.reply(`💬 _${pick(LIST)}_`)
}

handler.help = ['semangat']
handler.tags = ['fun']
handler.command = ['semangat', 'sema']

module.exports = handler;
