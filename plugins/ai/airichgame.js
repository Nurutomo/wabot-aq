// Migrated from plugins-foreign/rara-rewrite/rara-aiA-airichgame.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA-airichgame.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA-airichgame.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: koleksi game HTML lokal (assets/airich/games/*.html) yang dikirim
// ke chat — file itu milik Rara dan tidak ada di wabot, jadi ditulis ulang sebagai game
// TEKS yang bisa dimainkan lewat command (tanpa file HTML). Alias yang bentrok dengan
// plugin termuat (blok, breakout, c4, dino, flappy, flappybird, pong, ranjau) di-drop.
// Game: gantung, memori, susunangka (15-puzzle), sudoku, simon, suisut, carikata.
const SESS = new Map()
const key = (m, game) => m.chat + ':' + game
const WORDS = ['kucing', 'gajah', 'pisang', 'komputer', 'sepeda', 'gunung', 'pantai', 'bulan', 'bintang', 'apel', 'mangga', 'kereta', 'pesawat', 'buku', 'meja', 'kursi', 'harimau', 'elang', 'durian', 'rambutan', 'sungai', 'hutan', 'pasar', 'sekolah', 'jembatan', 'pelangi', 'kopi', 'teh', 'roti', 'keju']
const EMOJIS = ['🐶', '🐱', '🦊', '🐼', '🦁', '🐸', '🐵', '🦄']
const SUDOKU = { puzzle: [[5, 3, 0, 0, 7, 0, 0, 0, 0], [6, 0, 0, 1, 9, 5, 0, 0, 0], [0, 9, 8, 0, 0, 0, 0, 6, 0], [8, 0, 0, 0, 6, 0, 0, 0, 3], [4, 0, 0, 8, 0, 3, 0, 0, 1], [7, 0, 0, 0, 2, 0, 0, 0, 6], [0, 6, 0, 0, 0, 0, 2, 8, 0], [0, 0, 0, 4, 1, 9, 0, 0, 5], [0, 0, 0, 0, 8, 0, 0, 7, 9]], solution: [[5, 3, 4, 6, 7, 8, 9, 1, 2], [6, 7, 2, 1, 9, 5, 3, 4, 8], [1, 9, 8, 3, 4, 2, 5, 6, 7], [8, 5, 9, 7, 6, 1, 4, 2, 3], [4, 2, 6, 8, 5, 3, 7, 9, 1], [7, 1, 3, 9, 2, 4, 8, 5, 6], [9, 6, 1, 5, 3, 7, 2, 8, 4], [2, 8, 7, 4, 1, 9, 6, 3, 5], [3, 4, 5, 2, 8, 6, 1, 7, 9]] }
const SEARCH_WORDS = ['kucing', 'apel', 'buku', 'kopi', 'bulan']
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
function board15() { const b = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0]; for (let i = 0; i < 40; i++) { const z = b.indexOf(0); const opts = []; if (z % 4 > 0) opts.push(z - 1); if (z % 4 < 3) opts.push(z + 1); if (z >= 4) opts.push(z - 4); if (z < 12) opts.push(z + 4); const t = opts[Math.floor(Math.random() * opts.length)]; [b[z], b[t]] = [b[t], b[z]] } return b }
function show15(b) { const rows = []; for (let r = 0; r < 4; r++) rows.push(b.slice(r * 4, r * 4 + 4).map((v) => v === 0 ? '⬜' : String(v).padStart(2, ' ')).join(' ')); return rows.join('\n') }
function showSudoku(g) { return g.map((row) => row.map((v) => v === 0 ? '·' : v).join(' ')).join('\n') }
function wordGrid() {
  const g = Array.from({ length: 8 }, () => Array(8).fill('·'))
  const placed = []
  for (const w of SEARCH_WORDS) {
    const horiz = Math.random() > 0.5
    const r = Math.floor(Math.random() * (horiz ? 8 : 8 - w.length + 1))
    const c = Math.floor(Math.random() * (horiz ? 8 - w.length + 1 : 8))
    for (let i = 0; i < w.length; i++) { if (horiz) g[r][c + i] = w[i]; else g[r + i][c] = w[i] }
    placed.push(w)
  }
  const letters = 'abcdefghijklmnopqrstuvwxyz'
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (g[r][c] === '·') g[r][c] = letters[Math.floor(Math.random() * letters.length)]
  return { grid: g, words: placed }
}
const GAMES = ['gantung', 'memori', 'susunangka', 'sudoku', 'simon', 'suisut', 'carikata']
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'crk': 'carikata', 'crkt': 'carikata2', 'gmr': 'gameairich', 'gn': 'gantung', 'hang': 'hangmangame', 'puz': 'puzzlegeser', 'rchg': 'airichgame', 'simo': 'simonsays', 'susu': 'susunangka' };
  command = _ALIASMAP[command] || command;
  const arg = (text || '').trim()
  const cmd = command
  try {
    if (cmd === 'airichgame' || cmd === 'gameairich' || cmd === 'gameai') {
      const g = arg.toLowerCase().split(/\s+/)[0]
      if (!g) return m.reply(['🎮 *AIRich Games* (game teks)', '', '• ' + usedPrefix + 'gantung — tebak kata (hangman)', '• ' + usedPrefix + 'memori — cari pasangan emoji', '• ' + usedPrefix + 'susunangka — puzzle geser 15', '• ' + usedPrefix + 'sudoku — isi sudoku', '• ' + usedPrefix + 'simon — ulangi urutan warna', '• ' + usedPrefix + 'suisut <gunting/batu/kertas>', '• ' + usedPrefix + 'carikata — cari kata tersembunyi', '', 'Contoh: ' + usedPrefix + 'gantung'].join('\n'))
      if (!GAMES.includes(g)) return m.reply('Game "' + g + '" tidak ada di rewrite ini. Daftar: ' + usedPrefix + 'airichgame')
      return handler(m, { text: '', command: g, usedPrefix })
    }
    if (cmd === 'gantung' || cmd === 'hangmangame') {
      let s = SESS.get(key(m, 'gantung'))
      if (!s || !arg) {
        if (!s) { s = { word: WORDS[Math.floor(Math.random() * WORDS.length)], guessed: new Set(), wrong: 0 }; SESS.set(key(m, 'gantung'), s) }
        if (!arg) return m.reply('🎯 *Gantung* — tebak kata ' + s.word.length + ' huruf!\n' + s.word.split('').map((ch) => s.guessed.has(ch) ? ch : '_').join(' ') + `\nSalah: ${s.wrong}/6\nTebak: ${usedPrefix}gantung <huruf/kata>`)
      }
      const guess = arg.toLowerCase()
      if (guess.length === 1) {
        if (s.guessed.has(guess)) return m.reply('Huruf "' + guess + '" sudah ditebak.')
        s.guessed.add(guess)
        if (!s.word.includes(guess)) s.wrong++
      } else if (guess === s.word) {
        SESS.delete(key(m, 'gantung'))
        return m.reply('🎉 Benar! Katanya adalah *' + s.word + '*')
      } else { s.wrong++ }
      const shown = s.word.split('').map((ch) => s.guessed.has(ch) ? ch : '_').join(' ')
      if (s.wrong >= 6) { const w = s.word; SESS.delete(key(m, 'gantung')); return m.reply('💀 Kalah! Katanya adalah *' + w + '*\nMulai lagi: ' + usedPrefix + 'gantung') }
      if (!s.word.split('').some((ch) => !s.guessed.has(ch))) { SESS.delete(key(m, 'gantung')); return m.reply('🎉 Menang! Katanya adalah *' + s.word + '*') }
      return m.reply('🎯 ' + shown + `\nSalah: ${s.wrong}/6\nTebak: ${usedPrefix}gantung <huruf/kata>`)
    }
    if (cmd === 'memori' || cmd === 'memory') {
      let s = SESS.get(key(m, 'memori'))
      if (!s || !arg) {
        if (!s) { const deck = shuffle([...EMOJIS, ...EMOJIS]); s = { deck, found: new Set(), flips: 0 }; SESS.set(key(m, 'memori'), s) }
        if (!arg) return m.reply('🧠 *Memori* — cari 8 pasangan emoji!\nKotak 1-16, semua tertutup.\nBuka dua: ' + usedPrefix + 'memori <a> <b>  (contoh: ' + usedPrefix + 'memori 3 7)')
      }
      const [a, b] = arg.split(/\s+/).map(Number)
      if (!a || !b || a === b || a < 1 || b < 1 || a > 16 || b > 16) return m.reply('Format: ' + usedPrefix + 'memori <a> <b>  (1-16, dua kotak berbeda)')
      if (s.found.has(a) || s.found.has(b)) return m.reply('Salah satu kotak sudah terbuka permanen.')
      s.flips++
      const ea = s.deck[a - 1], eb = s.deck[b - 1]
      let msg = `Kotak ${a}: ${ea}   Kotak ${b}: ${eb}\n`
      if (ea === eb) { s.found.add(a); s.found.add(b); msg += '✅ Cocok! Pasangan ketemu.' } else msg += '❌ Beda, coba lagi.'
      if (s.found.size === 16) { SESS.delete(key(m, 'memori')); return m.reply(msg + `\n\n🎉 Semua pasangan ketemu dalam ${s.flips} percobaan!`) }
      return m.reply(msg + `\nKetemu: ${s.found.size / 2}/8 pasangan\nLanjut: ${usedPrefix}memori <a> <b>`)
    }
    if (cmd === 'susunangka' || cmd === 'puzzlegeser' || cmd === 'geser') {
      let s = SESS.get(key(m, 'susunangka'))
      if (!s) { s = { board: board15(), moves: 0 }; SESS.set(key(m, 'susunangka'), s) }
      if (arg) {
        const n = Number(arg)
        const z = s.board.indexOf(0), i = s.board.indexOf(n)
        if (!n || i === -1) return m.reply('Angka tidak ada di papan.\n' + show15(s.board))
        const ok = (Math.abs(z - i) === 1 && Math.floor(z / 4) === Math.floor(i / 4)) || Math.abs(z - i) === 4
        if (!ok) return m.reply('Angka ' + n + ' tidak bersebelahan dengan kotak kosong.\n' + show15(s.board))
        [s.board[z], s.board[i]] = [s.board[i], s.board[z]]
        s.moves++
        if (s.board.every((v, idx) => idx === 15 ? v === 0 : v === idx + 1)) { SESS.delete(key(m, 'susunangka')); return m.reply('🎉 Puzzle selesai dalam ' + s.moves + ' langkah!') }
      }
      return m.reply('🔢 *Susun Angka* (1-15 berurutan)\n```\n' + show15(s.board) + '\n```\nLangkah: ' + s.moves + '\nGeser: ' + usedPrefix + 'susunangka <angka>')
    }
    if (cmd === 'sudoku') {
      let s = SESS.get(key(m, 'sudoku'))
      if (!s) { s = { grid: SUDOKU.puzzle.map((r) => [...r]) }; SESS.set(key(m, 'sudoku'), s) }
      const parts = arg.split(/\s+/)
      if (parts[0] === 'cek') {
        const ok = s.grid.every((row, r) => row.every((v, c) => v === SUDOKU.solution[r][c]))
        if (ok) { SESS.delete(key(m, 'sudoku')); return m.reply('🎉 Sudoku selesai dengan benar!') }
        return m.reply('❌ Masih ada yang salah. Cek lagi kotaknya.\n```\n' + showSudoku(s.grid) + '\n```')
      }
      if (parts.length === 3) {
        const [r, c, v] = parts.map(Number)
        if (!r || !c || !v || r > 9 || c > 9 || v > 9) return m.reply('Format: ' + usedPrefix + 'sudoku <baris 1-9> <kolom 1-9> <angka 1-9>')
        if (SUDOKU.puzzle[r - 1][c - 1] !== 0) return m.reply('Kotak itu sudah terisi dari soal, tidak bisa diubah.')
        s.grid[r - 1][c - 1] = v
      } else if (arg) return m.reply('Format: ' + usedPrefix + 'sudoku <baris> <kolom> <angka>  atau  ' + usedPrefix + 'sudoku cek')
      return m.reply('🔢 *Sudoku*\n```\n' + showSudoku(s.grid) + '\n```\nIsi: ' + usedPrefix + 'sudoku <baris> <kolom> <angka>\nCek: ' + usedPrefix + 'sudoku cek')
    }
    if (cmd === 'simon' || cmd === 'simonsays') {
      let s = SESS.get(key(m, 'simon'))
      const colors = ['🔴', '🟢', '🔵', '🟡']
      if (!s || !arg) {
        if (!s) { s = { seq: [Math.floor(Math.random() * 4)], round: 1 }; SESS.set(key(m, 'simon'), s) }
        if (!arg) return m.reply('🎵 *Simon* — hafalkan urutan warna!\nRonde ' + s.round + ': ' + s.seq.map((i) => colors[i]).join(' ') + `\nUlangi dengan angka (0=🔴 1=🟢 2=🔵 3=🟡), contoh: ${usedPrefix}simon 0 2 1`)
      }
      const guess = arg.split(/\s+/).map(Number)
      if (guess.join(',') === s.seq.join(',')) {
        s.seq.push(Math.floor(Math.random() * 4)); s.round++
        return m.reply('✅ Benar! Ronde ' + s.round + ': ' + s.seq.map((i) => colors[i]).join(' ') + `\nUlangi: ${usedPrefix}simon <angka dipisah spasi>`)
      }
      SESS.delete(key(m, 'simon'))
      return m.reply('❌ Salah! Urutan benar: ' + s.seq.map((i) => colors[i]).join(' ') + `\nKamu sampai ronde ${s.round}. Mulai lagi: ${usedPrefix}simon`)
    }
    if (cmd === 'suisut') {
      const pick = arg.toLowerCase()
      const valid = { gunting: '✌️', batu: '✊', kertas: '✋' }
      if (!valid[pick]) return m.reply('Pilih: gunting, batu, atau kertas.\nContoh: ' + usedPrefix + 'suisut gunting')
      const bot = ['gunting', 'batu', 'kertas'][Math.floor(Math.random() * 3)]
      const win = { gunting: 'kertas', batu: 'gunting', kertas: 'batu' }
      const res = pick === bot ? '🤝 Seri!' : (win[pick] === bot ? '🎉 Kamu menang!' : '😅 Bot menang!')
      return m.reply(`${res}\nKamu: ${valid[pick]} ${pick}\nBot: ${valid[bot]} ${bot}`)
    }
    if (cmd === 'carikata' || cmd === 'carikata2') {
      let s = SESS.get(key(m, 'carikata'))
      if (!s || !arg) {
        if (!s) { const wg = wordGrid(); s = { ...wg, found: new Set() }; SESS.set(key(m, 'carikata'), s) }
        if (!arg) return m.reply('🔍 *Cari Kata* — temukan kata tersembunyi (mendatar/menurun):\n```\n' + s.grid.map((r) => r.join(' ')).join('\n') + '\n```\nCari: ' + SEARCH_WORDS.map((w) => s.found.has(w) ? '~~' + w + '~~' : w).join(', ') + `\nKlaim: ${usedPrefix}carikata <kata>`)
      }
      const w = arg.toLowerCase()
      if (!SEARCH_WORDS.includes(w)) return m.reply('Kata "' + w + '" bukan target. Target: ' + SEARCH_WORDS.join(', '))
      if (s.found.has(w)) return m.reply('Kata "' + w + '" sudah ketemu.')
      s.found.add(w)
      if (s.found.size === SEARCH_WORDS.length) { SESS.delete(key(m, 'carikata')); return m.reply('🎉 Semua kata ketemu! Kamu menang!') }
      return m.reply('✅ "' + w + '" ketemu! (' + s.found.size + '/' + SEARCH_WORDS.length + ')\nLanjut: ' + usedPrefix + 'carikata <kata>')
    }
    return m.reply('Game tidak dikenal. Daftar: ' + usedPrefix + 'airichgame')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'airichgame',
  alias: ['gameairich', 'gameai', 'gantung', 'hangmangame', 'memori', 'memory', 'simon', 'simonsays', 'suisut', 'susunangka', 'puzzlegeser', 'geser', 'sudoku', 'carikata', 'carikata2', 'rchg', 'crk', 'crkt', 'gmr', 'gn', 'hang', 'puz', 'simo', 'susu'],
  category: 'ai',
  description: 'AIRich Games — game teks (gantung, memori, susunangka, sudoku, simon, suisut, carikata)',
  usage: '.airichgame | .gantung <huruf> | .sudoku <baris> <kolom> <angka>'
}
handler.command = ['airichgame', 'carikata', 'carikata2', 'gameai', 'gameairich', 'gantung', 'geser', 'hangmangame', 'memori', 'memory', 'puzzlegeser', 'simon', 'simonsays', 'sudoku', 'suisut', 'susunangka', 'crk', 'crkt', 'gmr', 'gn', 'hang', 'puz', 'rchg', 'simo', 'susu']
handler.help = ['airichgame', 'gantung <huruf>', 'memori <a> <b>', 'susunangka <angka>', 'sudoku <baris> <kolom> <angka>', 'simon <angka>', 'suisut <gunting/batu/kertas>', 'carikata <kata>']
handler.tags = ['ai']
module.exports = handler