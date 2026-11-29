// Adaptasi Stage 2 Batch B (2026-11-28) — sumber: HITOSHIMD-V4 plugins/game/sambungkata.js (MIT, © Kureza MD).
// Plugin tipis: memanggil startGame() dari lib/game.js (engine HITOSHIMD) + game-session.js sebagai penangkap jawaban. Data soal di data/game/sambungkata.json. CATATAN: file ini TIDAK memakai lib/sambung-kata.js RTXZY (yang memakai itu plugin ESM RTXZY game-sambungkata.js, bukan file ini) — jadi lib RTXZY tidak disalin.
'use strict'
const { startGame } = require('../../lib/game.js')

let handler = async (m, { conn }) => {
  const sock = conn.sock
  const Reply = (text, mentions) => (Array.isArray(mentions) && mentions.length ? m.reply(String(text), m.chat, { mentions }) : m.reply(String(text)))
  await startGame('sambungkata', m, sock, Reply)
}
handler.help = ['sambungkata']
handler.tags = ['game']
handler.command = ['sambungkata', 'sm']

module.exports = handler
