// Diadaptasi dari xorizn-bot src/plugins/fun/rizz.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper pick di-inline (lib/fx sumber);
// bank gombalan (10) dibawa verbatim. Tanpa API, tanpa dep baru.
// Command dipertahankan: rizz, pickup, gombalan2.
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)] }
const L = [
  'Kamu tau gak bedanya kamu sama kopi? Kopi bikin melek, kamu bikin aku susah tidur ☕',
  'Bukan jam yang bikin aku telat, tapi mikirin kamu 🕰️',
  'Kamu pasti WiFi ya? Soalnya tiap deket kamu, aku langsung connect 📶',
  'Kalau kamu jadi soal ujian, aku rela remedial berkali-kali 📝',
  'Hari ini cerah, tapi gak secerah senyum kamu ☀️',
  'Aku bukan fotografer, tapi aku bisa bayangin kita berdua di satu frame 📸',
  'Kamu itu kayak password: susah ditebak, tapi aku gak mau ganti 🔐',
  'Apa kamu punya peta? Aku tersesat di matamu 🗺️',
  'Kamu pasti pajak ya, soalnya gak bisa aku hindari 💸',
  'Kalau cinta itu bug, aku gak mau di-fix kalau itu soal kamu 🐛'
]

let handler = async (m) => {
  return m.reply(`😏 *RIZZ MODE*\n\n${pickRandom(L)}\n\n_Dipakai dengan bijak ya!_`)
}
handler.help = ['rizz', 'pickup', 'gombalan2']
handler.tags = ['fun']
handler.command = /^(rizz|pickup|gombalan2|gom)$/i

module.exports = handler
