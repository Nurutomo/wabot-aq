// Adaptasi Stage 2 Batch B (2026-11-28) — sumber: HITOSHIMD-V4 plugins/game/tebakbendera.js (MIT, © Kureza MD).
// Plugin tipis: memanggil startGame() dari lib/game.js (engine HITOSHIMD) + game-session.js sebagai penangkap jawaban. Data soal di data/game/tebakbendera.json. CATATAN: file ini TIDAK memakai lib/sambung-kata.js RTXZY (yang memakai itu plugin ESM RTXZY game-sambungkata.js, bukan file ini) — jadi lib RTXZY tidak disalin.
'use strict'
const { startGame } = require('../../lib/game.js')

let handler = async (m, { conn }) => {
  const sock = conn.sock
  const Reply = (text, mentions) => (Array.isArray(mentions) && mentions.length ? m.reply(String(text), m.chat, { mentions }) : m.reply(String(text)))
  await startGame('tebakbendera', m, sock, Reply)
}
handler.help = ['tebakbendera']
handler.tags = ['game']
handler.command = ['tebakbendera', 'tea']

module.exports = handler
