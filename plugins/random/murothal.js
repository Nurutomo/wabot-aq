// Diadaptasi dari games-wabot (GPL-3.0-or-later) — plugins/murothal.js
// Daftar tautan juz dibawa verbatim dari sumber. Tautan j.mp diverifikasi
// hidup 2026-11-29 (sampel Juz 1 & Juz 30 resolve ke archive.org MP3, HTTP 200).
let handler = async (m, { conn }) => {
  await conn.reply(m.chat, "\r\nQUR'AN BOT:\r\nVia Copas {SEBARKAN}\r\n\r\n*YouTube:*\r\n_~Drawl Nag_\r\n\r\nJuz 1 ⇨ http://j.mp/2b8SiNO\r\nJuz 2 ⇨ http://j.mp/2b8RJmQ\r\nJuz 3 ⇨ http://j.mp/2bFSrtF\r\nJuz 4 ⇨ http://j.mp/2b8SXi3\r\nJuz 5 ⇨ http://j.mp/2b8RZm3\r\nJuz 6 ⇨ http://j.mp/28MBohs\r\nJuz 7 ⇨ http://j.mp/2bFRIZC\r\nJuz 8 ⇨ http://j.mp/2bufF7o\r\nJuz 9 ⇨ http://j.mp/2byr1bu\r\nJuz 10 ⇨ http://j.mp/2bHfyUH\r\nJuz 11 ⇨ http://j.mp/2bHf80y\r\nJuz 12 ⇨ http://j.mp/2bWnTby\r\nJuz 13 ⇨ http://j.mp/2bFTiKQ\r\nJuz 14 ⇨ http://j.mp/2b8SUTA\r\nJuz 15 ⇨ http://j.mp/2bFRQIM\r\nJuz 16 ⇨ http://j.mp/2b8SegG\r\nJuz 17 ⇨ http://j.mp/2brHsFz\r\nJuz 18 ⇨ http://j.mp/2b8SCfc\r\nJuz 19 ⇨ http://j.mp/2bFSq95\r\nJuz 20 ⇨ http://j.mp/2brI1zc\r\nJuz 21 ⇨ http://j.mp/2b8VcBO\r\nJuz 22 ⇨ http://j.mp/2bFRxNP\r\nJuz 23 ⇨ http://j.mp/2brItxm\r\nJuz 24 ⇨ http://j.mp/2brHKw5\r\nJuz 25 ⇨ http://j.mp/2brImlf\r\nJuz 26 ⇨ http://j.mp/2bFRHF2\r\nJuz 27 ⇨ http://j.mp/2bFRXno\r\nJuz 28 ⇨ http://j.mp/2brI3ai\r\nJuz 29 ⇨ http://j.mp/2bFRyBF\r\nJuz 30 ⇨ http://j.mp/2bFREcc\r\n".trim(), m)
}
handler.help = ['murothal']
handler.tags = ['quotes']
handler.command = /^(murothal|mur)$/i

module.exports = handler
