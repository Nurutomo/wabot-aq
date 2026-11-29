// Adaptasi dari xorizn-bot src/plugins/fun/tebakangka.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; getUser/save/rp/rand dari lib/game diganti
// global.db.data.users (pola plugins/game/adventure.js + plugins/game/tebakangka.js Stage 2).
// CATATAN NAMA: plugins/game/tebakangka.js (Stage 2, Shiraori) adalah fitur BERBEDA — command-nya
// 'angka' (tebak 0-9, hadiah XP). File ini command-nya 'tebakangka'/'tebak' (tebak 1-100,
// 7 kesempatan, hadiah money). Kedua command bebas bentrok (dicek segar 2026-11-29).
// State game in-memory per chat (Map), kedaluwarsa 10 menit — sama seperti sumber.
const games = new Map() // jid chat -> { n, left, at }
const EXPIRE = 10 * 60 * 1000

let handler = async (m, { args, command, usedPrefix }) => {
  const _ALIASMAP = { 'tka': 'tebakangka' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let g = games.get(m.chat)
  if (g && Date.now() - g.at > EXPIRE) {
    games.delete(m.chat)
    g = null
  }

  if (command === 'tebakangka') {
    if (g) return m.reply(`Game masih berjalan. Tebak dengan ${usedPrefix}tebak <angka>`)
    games.set(m.chat, { n: 1 + Math.floor(Math.random() * 100), left: 7, at: Date.now() })
    return m.reply(`Aku memilih angka 1-100. Kamu punya 7 kesempatan.\nTebak dengan ${usedPrefix}tebak <angka>`)
  }

  if (!g) return m.reply(`Belum ada game. Mulai dengan ${usedPrefix}tebakangka`)
  const guess = Number(args[0])
  if (!Number.isInteger(guess) || guess < 1 || guess > 100) return m.reply('Masukkan angka 1-100.')

  g.left--
  if (guess === g.n) {
    const reward = 5000 * (g.left + 1)
    games.delete(m.chat)
    const user = global.db.data.users[m.sender]
    user.money = (user.money || 0) + reward
    return m.reply(`Benar! Angkanya ${g.n}. Hadiah Rp${reward.toLocaleString('id-ID')}.`)
  }
  if (g.left <= 0) {
    games.delete(m.chat)
    return m.reply(`Kesempatan habis. Angkanya ${g.n}.`)
  }
  m.reply(`${guess < g.n ? 'Terlalu kecil' : 'Terlalu besar'}. Sisa ${g.left} kesempatan.`)
}
handler.help = ['tebakangka', 'tebak <angka>']
handler.tags = ['fun']
handler.command = /^(tebakangka|tebak|tka)$/i

module.exports = handler
