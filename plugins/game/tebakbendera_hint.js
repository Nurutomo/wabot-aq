// Adaptasi dari games-wabot plugins/tebakbendera_hint.js (2022) untuk wabot-aq
// v2.7.0 (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Perubahan BESAR: sumber membaca `conn.tebakbendera[id][1].name` (state game
// games-wabot) yang TIDAK ADA di target. Target menyimpan sesi game di
// `global.gameSessions[m.chat]` (lib/game.js, dipakai plugins/game/
// tebakbendera.js): { gameType, soal, jawaban, ... } dengan jawaban string
// huruf kecil (atau array). Hint ini membaca sesi itu dan hanya aktif bila
// game yang berjalan adalah tebakbendera. Logika maskir konsonan sama dengan
// sumber: huruf konsonan diganti `_`.
// Cek konflik 2026-11-29: `benderaapa` BEBAS di plugins/ + plugins-foreign/.
let handler = async (m, { conn }) => {
  let s = (global.gameSessions || {})[m.chat]
  if (!s || s.gameType !== 'tebakbendera') throw false
  let ans = Array.isArray(s.jawaban) ? s.jawaban[0] : s.jawaban
  ans = String(ans || '')
  if (!ans) throw false
  m.reply('```' + ans.replace(/[bcdfghjklmnpqrstvwxyz]/g, '_') + '```')
}

handler.help = ['benderaapa']
handler.tags = ['game']
handler.command = /^benderaapa$|^ben$/i
handler.limit = true

module.exports = handler
