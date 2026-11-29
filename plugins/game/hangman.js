// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/hangman.js
// Perubahan: lib/hangman.js (bank kata) disalin inline; tombol lib/interactive.js + lib/richgame.js tidak ada di target, diganti teks (.hm <huruf|kata>, .hm petunjuk, .hm stop). Alias tebakkata DIBUANG (dipakai plugins/game/tebakkata.js target).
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

const WORDS = {
  Hewan: ['kucing', 'harimau', 'jerapah', 'kelinci', 'kambing', 'bebek', 'burung', 'buaya', 'kupu', 'komodo', 'orangutan', 'cicak', 'lumba', 'penyu'],
  Buah: ['mangga', 'jeruk', 'pisang', 'semangka', 'durian', 'rambutan', 'nanas', 'apel', 'anggur', 'salak', 'melon', 'manggis'],
  Makanan: ['rendang', 'bakso', 'gudeg', 'sate', 'soto', 'gado', 'nasi', 'tempe', 'pempek', 'martabak', 'ketupat', 'siomay'],
  Kota: ['jakarta', 'bandung', 'surabaya', 'medan', 'makassar', 'palembang', 'semarang', 'yogyakarta', 'pontianak', 'denpasar', 'balikpapan', 'padang'],
  Benda: ['kursi', 'lemari', 'televisi', 'payung', 'kompor', 'sepatu', 'kacamata', 'dompet', 'jendela', 'kulkas', 'gitar', 'sepeda'],
  Teknologi: ['komputer', 'internet', 'keyboard', 'aplikasi', 'browser', 'password', 'server', 'program', 'laptop', 'kamera', 'router', 'database']
}
function randomWord() {
  const cats = Object.keys(WORDS)
  const cat = cats[Math.floor(Math.random() * cats.length)]
  const list = WORDS[cat]
  return { category: cat, word: list[Math.floor(Math.random() * list.length)] }
}
const masked = (word, guessed) => [...word].map((c) => (guessed.has(c) ? c.toUpperCase() : '＿')).join(' ')
const solved = (word, guessed) => [...word].every((c) => guessed.has(c))
const sessions = new Map() // chat -> { word, category, guessed:Set, wrong:Set, lives, exp }
const MAX_LIVES = 6
const REWARD = 8000
const hearts = (n) => '❤️'.repeat(n) + '🖤'.repeat(MAX_LIVES - n)
function board(s, note = '') {
  return [
    '🔤 *HANGMAN*',
    `Kategori: ${s.category}`, '',
    `*${masked(s.word, s.guessed)}*`, '',
    `Nyawa: ${hearts(s.lives)}`,
    `Huruf salah: ${s.wrong.size ? [...s.wrong].join(' ').toUpperCase() : '-'}`,
    note,
    '',
    '_Tebak dengan_ `.hm <huruf>` _atau_ `.hm <kata lengkap>`'
  ].filter((l) => l !== '').join('\n')
}
function end(m, s, win, who) {
  sessions.delete(m.chat)
  let text = win ? `🎉 *BENAR!* Katanya: *${s.word.toUpperCase()}*` : `💀 *GAME OVER!* Katanya: *${s.word.toUpperCase()}*`
  if (win && who) {
    const u = global.db.data.users[who]
    u.money += REWARD
    text += `\n@${String(who).split('@')[0]} mendapat ${rp(REWARD)}`
    return m.reply(`🔤 *HANGMAN*\n\n${text}`, m.chat, { mentions: [who] })
  }
  return m.reply(`🔤 *HANGMAN*\n\n${text}`)
}
let handler = async (m, { args, usedPrefix }) => {
  const s = sessions.get(m.chat)
  const arg = (args[0] || '').toLowerCase()
  if (!s) {
    if (arg === 'stop') return m.reply('Tidak ada permainan aktif.')
    const { category, word } = randomWord()
    const state = { word, category, guessed: new Set(), wrong: new Set(), lives: MAX_LIVES }
    sessions.set(m.chat, state)
    return m.reply(board(state) + `\n\n💡 Petunjuk: ${usedPrefix}hm petunjuk (bayar 1 nyawa) • 🏳️ Menyerah: ${usedPrefix}hm stop`)
  }
  if (!arg) return m.reply(board(s))
  if (arg === 'stop' || arg === 'nyerah') return end(m, s, false)
  if (arg === 'petunjuk' || arg === 'hint') {
    const hidden = [...new Set([...s.word])].filter((c) => !s.guessed.has(c))
    if (s.lives <= 1) return m.reply('Nyawa tinggal satu, petunjuk tidak bisa dipakai.')
    s.lives--
    s.guessed.add(hidden[Math.floor(Math.random() * hidden.length)])
    if (solved(s.word, s.guessed)) return end(m, s, true, m.sender)
    return m.reply(board(s, '💡 Satu huruf dibuka.'))
  }
  if (!/^[a-z]+$/.test(arg)) return m.reply('Tebak dengan huruf a-z atau kata lengkap tanpa spasi/angka.')
  if (arg.length > 1) {
    if (arg === s.word) return end(m, s, true, m.sender)
    s.lives--
    if (s.lives <= 0) return end(m, s, false)
    return m.reply(board(s, `❌ Bukan "${arg.toUpperCase()}".`))
  }
  if (s.guessed.has(arg) || s.wrong.has(arg)) return m.reply(`Huruf ${arg.toUpperCase()} sudah ditebak.`)
  let note
  if (s.word.includes(arg)) {
    s.guessed.add(arg)
    note = `✅ Ada huruf ${arg.toUpperCase()}!`
    if (solved(s.word, s.guessed)) return end(m, s, true, m.sender)
  } else {
    s.wrong.add(arg)
    s.lives--
    note = `❌ Tidak ada huruf ${arg.toUpperCase()}.`
    if (s.lives <= 0) return end(m, s, false)
  }
  await m.reply(board(s, note))
}
handler.help = ['hangman']
handler.tags = ['game']
handler.command = /^(hangman|hm|ha)$/i
module.exports = handler
