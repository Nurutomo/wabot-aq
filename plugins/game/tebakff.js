/**
 * tebakff — adaptasi dari HITOSHIMD-V4 plugins/game/tebakff.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Soal dari API https://api.siputzx.my.id/api/games/karakter-freefire (terverifikasi hidup 2026-11-28).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('tebakff', conn, m, usedPrefix)
}
handler.help = ['tebakff']
handler.tags = ['game']
handler.command = /^tebakff$|^tef$/i

module.exports = handler
