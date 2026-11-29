// Diadaptasi dari xorizn-bot src/plugins/fun/alasan.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper pick di-inline (lib/fx sumber);
// bank alasan (12) dan penutup (4) dibawa verbatim. Tanpa API, tanpa dep baru.
// Command dipertahankan: alasan, excuse, ngeles.
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)] }
const W = ['Maaf, tadi sinyalku hilang total', 'Aku ketiduran, alarm gak bunyi', 'HP-ku mati kehabisan baterai', 'Ban motor bocor di jalan', 'Kucingku sakit mendadak', 'Listrik padam sejak pagi', 'Aku lupa kalau hari ini ada acara', 'Lagi antre panjang banget di bank', 'Perutku sakit tiba-tiba', 'Ada tamu dadakan di rumah', 'Hujan deras, jalanan banjir', 'Laptop-ku restart sendiri waktu update']
const E = ['Percayalah, ini kejadian beneran 🙏', 'Sumpah, bukan alasan dibuat-buat 😭', 'Besok pasti kuganti ya!', 'Mohon dimaklumi 🙇']

let handler = async (m) => {
  return m.reply(`🙇 *GENERATOR ALASAN*\n\n"${pickRandom(W)}. ${pickRandom(E)}"\n\n_Gunakan dengan tanggung jawab._`)
}
handler.help = ['alasan', 'excuse', 'ngeles']
handler.tags = ['fun']
handler.command = /^(alasan|excuse|ngeles)$/i

module.exports = handler
