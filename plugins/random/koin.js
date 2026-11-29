// Diadaptasi dari xorizn-bot src/plugins/fun/koin.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper pick di-inline (lib/game sumber).
// Tanpa API, tanpa dep baru. Command dipertahankan: koin, coin, flip.
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)] }

let handler = async (m) => {
  return m.reply(`Hasilnya: *${pickRandom(['Kepala', 'Ekor'])}*`)
}
handler.help = ['koin', 'coin', 'flip']
handler.tags = ['fun']
handler.command = /^(koin|coin|flip)$/i

module.exports = handler
