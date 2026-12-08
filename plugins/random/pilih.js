// Adaptasi dari xorizn-bot src/plugins/fun/pilih.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; pick dari lib/game diganti pickRandom lokal.
// PENTING: alias sumber 'pick' TIDAK dipasang — plugins/random/pickk.js sudah memakai
// handler.command /^pick/i (cocok juga untuk 'pick' persis). Command yang dipasang: pilih saja.
let handler = async (m, { text, usedPrefix }) => {
  const options = text.split(/\s*(?:\||,|\batau\b)\s*/i).map((s) => s.trim()).filter(Boolean)
  if (options.length < 2) return m.reply(`Beri minimal 2 pilihan.\nContoh: ${usedPrefix}pilih makan | tidur | main game`)
  m.reply(`Aku pilih: *${pickRandom(options)}*`)
}
handler.help = ['pilih <a | b | c>']
handler.tags = ['fun']
handler.command = /^pilih$/i

module.exports = handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}
