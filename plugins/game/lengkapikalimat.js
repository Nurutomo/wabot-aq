/**
 * lengkapikalimat — adaptasi dari HITOSHIMD-V4 plugins/game/lengkapikalimat.js (Kureza MD, GPL-3.0).
 * Mesin soal: ./_hitoshi-engine.js. Bank soal lokal data/game/lengkapikalimat.json (103 soal, teks peribahasa).
 * Jawaban ditangani hitoshi-game-answer.js (.jawab / balas pesan soal / .nyerah).
 */
'use strict'

const { startGame } = require('./_hitoshi-engine')

let handler = async (m, { conn, usedPrefix }) => {
  await startGame('lengkapikalimat', conn, m, usedPrefix)
}
handler.help = ['lengkapikalimat']
handler.tags = ['game']
handler.command = /^lengkapikalimat$|^le$/i

module.exports = handler
