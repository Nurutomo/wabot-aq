// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/anagram.js
// Perubahan: lib/game.js + lib/utils.js + lib/gamesession.js sumber tidak ada di target; helper di-port inline, storage memakai global.db.data. shuffle/pick dari lib/fx.js sumber di-port inline.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function parseAmount(raw, all) {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  if (s === 'all' || s === 'semua') return all
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}
function duration(ms) {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const d = s % 60
  return [h && `${h} jam`, m && `${m} menit`, (d || (!h && !m)) && `${d} detik`].filter(Boolean).join(' ')
}

const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }
const W = ['komputer', 'sekolah', 'bahagia', 'perpustakaan', 'indonesia', 'matahari', 'keluarga', 'petualang', 'makanan', 'telepon', 'pelangi', 'universitas', 'pesawat', 'gunung', 'kebudayaan', 'olahraga', 'internet', 'sahabat', 'kemerdekaan', 'jendela']
const games = new Map() // chat -> {word, exp}
let handler = async (m, { args, usedPrefix }) => {
  const g = games.get(m.chat)
  if (g && Date.now() > g.exp) games.delete(m.chat)
  if (args.length && games.has(m.chat)) {
    const cur = games.get(m.chat)
    if (args.join('').toLowerCase() === cur.word) {
      games.delete(m.chat)
      const u = global.db.data.users[m.sender]
      const win = 5000 + cur.word.length * 1000
      u.money += win; u.exp += 500
      return m.reply(`✅ *Benar!* Kata: *${cur.word}*\n▬ *Hadiah:* ${rp(win)}\n▬ *EXP:* +500`)
    }
    return m.reply('❌ Belum tepat, coba lagi!')
  }
  const word = pick(W)
  let scr = word
  for (let i = 0; i < 6 && scr === word; i++) scr = shuffle([...word]).join('')
  games.set(m.chat, { word, exp: Date.now() + 120000 })
  await m.reply(`🔠 *ANAGRAM*\n\nSusun huruf ini jadi kata:\n『 *${scr.toUpperCase().split('').join(' ')}* 』\n\n▬ *Petunjuk:* ${word.length} huruf, diawali "${word[0].toUpperCase()}"\n_Jawab dengan ${usedPrefix}anagram <jawaban> dalam 2 menit._`)
}
handler.help = ['anagram']
handler.tags = ['game']
handler.command = /^(acakkata|anagram|ac|an)$/i
module.exports = handler
