/**
 * tebakgenshin — adaptasi dari HITOSHIMD-V4 plugins/game/tebakgenshin.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/tebakgenshin.json (66 soal, gambar karakter).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebakgenshin', conn, m, usedPrefix)
}
handler.help = ['tebakgenshin']
handler.tags = ['game']
handler.command = /^tebakgenshin$|^tin$/i

module.exports = handler
