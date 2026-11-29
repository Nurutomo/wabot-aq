/**
 * tebakinggris — adaptasi dari HITOSHIMD-V4 plugins/game/tebakinggris.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/tebakinggris.json (20 soal kosakata kasar Inggris-Indonesia).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebakinggris', conn, m, usedPrefix)
}
handler.help = ['tebakinggris']
handler.tags = ['game']
handler.command = /^tebakinggris$|^tis$/i

module.exports = handler
