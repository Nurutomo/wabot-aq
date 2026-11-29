/**
 * SHIM DELEGASI — perbaikan §6 (2026-11-29, fix-section6).
 *
 * File ini dulu engine kuis kedua (Batch C Stage 2, adaptasi HITOSHIMD-V4
 * lib/game.js): `startGame(gameType, conn, m, usedPrefix)` dengan bank soal
 * 9 game + API siputzx. Kini SATU-SATUNYA implementasi engine adalah
 * `lib/game.js` (mencakup ke-9 game itu + 15 lainnya); perbaikan terbaik
 * file ini sudah digabung ke sana (pangkas teks soal 600 karakter, teks soal
 * tebakjkt, caption menyebut `.jawab`).
 *
 * Shim ini dipertahankan supaya 9 game Batch C tidak perlu diubah:
 * tebakanime, tebakgame, tebakff, tebakjkt, lengkapikalimat, tebaklogo,
 * tebakgenshin, tebakhero, tebakinggris — semuanya memanggil
 * `require('./_hitoshi-engine')` dengan tanda tangan lama. Isi sesi yang
 * ditulis ke `global.gameSessions` dan penilaiannya tidak berubah: sesi
 * dibuat `lib/game.js`, dinilai penangkap tunggal
 * `plugins/game/game-session.js` (+500 XP).
 */
'use strict'

const libGame = require('../../lib/game.js')

async function startGame (gameType, conn, m, usedPrefix) {
  const sock = (conn && conn.sock) || conn
  const Reply = (text, mentions) => {
    if (conn && typeof conn.reply === 'function') return conn.reply(m.chat, String(text), m)
    if (typeof m.reply === 'function') return m.reply(String(text))
    return Promise.resolve(null)
  }
  await libGame.startGame(gameType, m, sock, Reply)
}

module.exports = { startGame, gameConfig: libGame.gameConfig, TIMEOUT_MS: 60000 }
