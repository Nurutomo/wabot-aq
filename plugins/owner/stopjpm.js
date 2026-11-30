// Stop JPM — hentikan proses JPM yang sedang berjalan (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/stopjpm.js (verbatim secara logika).
// Perbedaan: kontrak aurora ({config, handler}) -> kontrak wabot-aq;
// flag global.stopjpm / global.statusjpm sama seperti sumber dan dipakai
// bersama jpm.js / jpmupdate.js / jpmht.js.
let handler = async (m, { }) => {
  if (!global.statusjpm) {
    return m.reply(`❌ Tidak ada JPM yang sedang berjalan.`)
  }
  global.stopjpm = true
  return m.reply(`⏹️ *STOP JPM*\nMenghentikan proses JPM...`)
}

handler.help = ['stopjpm']
handler.tags = ['owner']
handler.command = /^(stopjpm|stopjaser|stopjasher|stom|stor)$/i
handler.rowner = true

module.exports = handler
