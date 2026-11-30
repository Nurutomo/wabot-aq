/**
 * tebakhero — adaptasi dari HITOSHIMD-V4 plugins/game/tebakhero.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/tebakhero.json (52 soal, gambar hero).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebakhero', conn, m, usedPrefix)
}
handler.help = ['tebakhero']
handler.tags = ['game']
handler.command = /^tebakhero$|^teo$/i

module.exports = handler
