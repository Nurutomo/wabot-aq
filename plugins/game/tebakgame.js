/**
 * tebakgame — adaptasi dari HITOSHIMD-V4 plugins/game/tebakgame.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/tebakgame.json (37 soal, gambar sampul game).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebakgame', conn, m, usedPrefix)
}
handler.help = ['tebakgame']
handler.tags = ['game']
handler.command = /^tebakgame$|^tme$/i

module.exports = handler
