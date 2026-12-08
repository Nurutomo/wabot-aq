/**
 * tebakanime — adaptasi dari HITOSHIMD-V4 plugins/game/tebakanime.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/tebakanime.json (145 soal, gambar + deskripsi karakter).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebakanime', conn, m, usedPrefix)
}
handler.help = ['tebakanime']
handler.tags = ['game']
handler.command = /^tebakanime$|^tee$/i

module.exports = handler
