/**
 * DIPENSIUNKAN — perbaikan §6 (2026-11-29, fix-section6).
 *
 * File ini dulu penangkap jawaban kedua (Batch C Stage 2) untuk sesi
 * `global.gameSessions`: mendaftarkan command `.jawab`/`.nyerah`/`.menyerah`
 * + hook `before`, dengan hadiah +500 XP. Karena dispatcher target tidak
 * menghentikan dispatch setelah satu plugin menangani perintah, `.jawab`
 * diproses DUA kali — `plugins/game/game-session.js` (Batch B) memproses +
 * menghapus sesi, lalu file ini menemukan sesi sudah hilang dan membalas
 * "Tidak ada game yang sedang berlangsung". Hadiah juga tidak konsisten
 * (+500 XP vs +1-5 limit, tergantung urutan load).
 *
 * Penyatuan §6: SATU penangkap jawaban + SATU engine kuis.
 * - Penangkap tunggal: `plugins/game/game-session.js` (command + before
 *   dipertahankan; hadiah disatukan ke +500 XP, standar target).
 * - Engine tunggal: `lib/game.js` (implementasi startGame);
 *   `plugins/game/_hitoshi-engine.js` kini hanya shim delegasi tipis.
 *
 * File ini sengaja TIDAK dihapus: loader/watcher dan riwayat stage merujuk
 * namanya, dan backup tersimpan sebagai `hitoshi-game-answer.js.bak.20261129`.
 * Modul ini mengekspor handler kosong tanpa `command`, `help`, `tags`, maupun
 * `before` — loader memuatnya sebagai plugin tanpa perintah, jadi tidak ada
 * lagi pendaftaran ganda. Jangan menambahkan kembali `handler.command` atau
 * `handler.before` di sini; semua logika jawab/nyerah tinggal di
 * `game-session.js`.
 */
'use strict'

let handler = async () => {}
module.exports = handler
