/**
 * tebaklogo — adaptasi dari HITOSHIMD-V4 plugins/game/tebaklogo.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/tebaklogo.json (153 soal, gambar logo + deskripsi).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebaklogo', conn, m, usedPrefix)
}
handler.help = ['tebaklogo']
handler.tags = ['game']
handler.command = /^tebaklogo$|^tgo$/i

module.exports = handler
