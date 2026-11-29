// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/game/tictactoev2.js
// Perubahan: engine aurora (database/functions, safeReply/safeReact + parseMention) tidak ada di
// target; kelas TicTacToeV2 + render papan + alur room disalin, pengiriman memakai m.reply target
// (mentions via m.reply(teks, m.chat, { mentions })), koin sumber -> money target, room disimpan
// di Map modul (bukan global.tictactoev2Games). Gerakan diketik sebagai pesan biasa (angka 1-9
// fase taruh, "dari ke" fase pindah, "nyerah" menyerah) dan ditangani handler.before.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).
const WIN_COMBOS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
]
function getAdjacent(pos) {
  const row = Math.floor(pos / 3)
  const col = pos % 3
  const result = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const r = row + dr
      const c = col + dc
      if (r >= 0 && r < 3 && c >= 0 && c < 3) result.push(r * 3 + c)
    }
  }
  return result
}
class TicTacToeV2 {
  constructor(playerX, playerO) {
    this.playerX = playerX
    this.playerO = playerO
    this.board = Array(9).fill(null)
    this.currentTurn = 'X'
    this.phase = 1
    this.placedX = 0
    this.placedO = 0
    this.positionHistory = []
    this.turns = 0
  }
  get currentPlayer() { return this.currentTurn === 'X' ? this.playerX : this.playerO }
  boardSnapshot() { return this.board.map((c) => c || '.').join('') }
  checkWin(sym) { return WIN_COMBOS.some(([a, b, c]) => this.board[a] === sym && this.board[b] === sym && this.board[c] === sym) }
  place(sender, pos) {
    if (this.phase !== 1) return 'phase_error'
    if (sender !== this.currentPlayer) return 'wrong_turn'
    if (pos < 0 || pos > 8) return 'invalid'
    if (this.board[pos] !== null) return 'occupied'
    const sym = this.currentTurn
    this.board[pos] = sym
    if (sym === 'X') this.placedX++
    else this.placedO++
    this.turns++
    this.currentTurn = this.currentTurn === 'X' ? 'O' : 'X'
    if (this.placedX === 3 && this.placedO === 3) this.phase = 2
    return 'ok'
  }
  move(sender, from, to) {
    if (this.phase !== 2) return 'phase_error'
    if (sender !== this.currentPlayer) return 'wrong_turn'
    if (from < 0 || from > 8 || to < 0 || to > 8) return 'invalid'
    if (from === to) return 'invalid'
    const sym = this.currentTurn
    if (this.board[from] !== sym) return 'not_yours'
    if (this.board[to] !== null) return 'occupied'
    this.board[from] = null
    this.board[to] = sym
    this.turns++
    this.currentTurn = this.currentTurn === 'X' ? 'O' : 'X'
    this.positionHistory.push(this.boardSnapshot())
    return 'ok'
  }
  isRepetitionDraw() {
    if (this.positionHistory.length < 5) return false
    const last = this.positionHistory[this.positionHistory.length - 1]
    return this.positionHistory.filter((s) => s === last).length >= 5
  }
  get winner() {
    if (this.checkWin('X')) return this.playerX
    if (this.checkWin('O')) return this.playerO
    return null
  }
}

const rooms = new Map() // roomId -> { id, chat, name, game, state, createdAt }
const NUM_EMOJI = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']
function renderBoard(board) {
  const cells = board.map((cell, i) => {
    if (cell === 'X') return '❌'
    if (cell === 'O') return '⭕'
    return NUM_EMOJI[i]
  })
  return `┌─────────────┐\n│ ${cells[0]} ${cells[1]} ${cells[2]} │\n│ ${cells[3]} ${cells[4]} ${cells[5]} │\n│ ${cells[6]} ${cells[7]} ${cells[8]} │\n└─────────────┘`
}
function phaseLabel(phase, placedX, placedO) {
  if (phase === 1) return `📍 *Fase Taruh* — ❌ ${placedX}/3  ⭕ ${placedO}/3`
  return '🔀 *Fase Pindah* — gerakkan bidakmu!'
}
const numOf = (jid) => String(jid).split('@')[0]

let handler = async (m, { args, usedPrefix }) => {
  const roomName = (args || []).join(' ').trim()
  const existingRoom = [...rooms.values()].find((r) =>
    r.state === 'PLAYING' && [r.game.playerX, r.game.playerO].includes(m.sender)
  )
  if (existingRoom) {
    return m.reply('Kamu masih dalam game nih~\n\nSelesaikan dulu atau ketik *nyerah* untuk menyerah ya~')
  }
  let room = [...rooms.values()].find((r) =>
    r.state === 'WAITING' && r.chat === m.chat && (roomName ? r.name === roomName : true)
  )
  if (room) {
    room.game.playerO = m.sender
    room.state = 'PLAYING'
    const board = renderBoard(room.game.board)
    await m.reply(
      `☆ *TIC TAC TOE V2* ★\n\nYeay~ partner ditemukan! Ayo mulai~ ⭐\n\n❌ @${numOf(room.game.playerX)}\n⭕ @${numOf(room.game.playerO)}\n\n${board}\n\n${phaseLabel(1, 0, 0)}\n> Giliran: @${numOf(room.game.currentPlayer)}\n\n╭┈┈⬡「 📋 *CARA MAIN* 」\n┃ Fase taruh: ketik angka *1-9*\n┃ Fase pindah: ketik *dari ke* (misal: *1 9*)\n┃ Ketik *nyerah* untuk menyerah\n╰┈┈┈┈┈┈┈┈⬡`,
      m.chat, { mentions: [room.game.playerX, room.game.playerO] }
    )
    return
  }
  const roomId = 'tttv2_' + Date.now()
  rooms.set(roomId, { id: roomId, chat: m.chat, name: roomName || null, game: new TicTacToeV2(m.sender, null), state: 'WAITING', createdAt: Date.now() })
  const t = setTimeout(() => {
    if (rooms.get(roomId) && rooms.get(roomId).state === 'WAITING') rooms.delete(roomId)
  }, 300000)
  if (t.unref) t.unref()
  await m.reply(
    `☆ *TIC TAC TOE V2* ★\n\nRoom dibuat~ Menunggu partner~ 💕\n\n> Ketik \`${usedPrefix}tictactoev2${roomName ? ' ' + roomName : ''}\` untuk join\n> Room expired dalam 5 menit ya~`
  )
}

async function handleWin(m, room, winner, board) {
  const loser = winner === room.game.playerX ? room.game.playerO : room.game.playerX
  const winnerUser = global.db.data.users[winner]
  if (winnerUser) winnerUser.money += 1000
  await m.reply(
    `🎉 *GAME OVER!*\n\n${board}\n\n⭐ @${numOf(winner)} menang! +Rp1.000 money~ Hebat banget! 💕\n😔 @${numOf(loser)} kalah~ Semangat lagi ya~`,
    m.chat, { mentions: [winner, loser] }
  )
  rooms.delete(room.id)
  return true
}

handler.before = async function (m, { match }) {
  if (m.isBaileys) return
  if (match && match[0] && match[0][0]) return // pesan command, bukan gerakan
  const text = (m.text || '').trim()
  if (!text) return
  const room = [...rooms.values()].find((r) =>
    r.state === 'PLAYING' && r.chat === m.chat && [r.game.playerX, r.game.playerO].includes(m.sender)
  )
  if (!room) return
  const low = text.toLowerCase()
  if (['nyerah', 'surrender', 'give up'].includes(low)) {
    const winner = m.sender === room.game.playerX ? room.game.playerO : room.game.playerX
    const loser = m.sender
    const winnerUser = global.db.data.users[winner]
    if (winnerUser) winnerUser.money += 500
    await m.reply(
      `🏳️ *MENYERAH!*\n\n@${numOf(loser)} menyerah~ 😔\n@${numOf(winner)} menang! +Rp500 money ⭐`,
      m.chat, { mentions: [winner, loser] }
    )
    rooms.delete(room.id)
    return true
  }
  const parts = text.split(/\s+/).map(Number)
  const validNumbers = parts.length > 0 && parts.length <= 2 && parts.every((n) => !isNaN(n) && n >= 1 && n <= 9)
  if (!validNumbers) return
  if (room.game.phase === 1 && parts.length === 1) {
    const pos = parts[0] - 1
    const result = room.game.place(m.sender, pos)
    if (result === 'wrong_turn') { await m.reply('Bukan giliranmu nih~ Sabar ya~ 💕'); return true }
    if (result === 'occupied') { await m.reply('Posisi itu sudah ada bidaknya~ Pilih yang lain ya~ 🌸'); return true }
    if (result === 'invalid') { await m.reply('Angkanya harus 1-9 ya~ ✨'); return true }
    const board = renderBoard(room.game.board)
    const winner = room.game.winner
    if (winner) return handleWin(m, room, winner, board)
    const isPhase2 = room.game.phase === 2
    await m.reply(
      `☆ *TIC TAC TOE V2* ★\n\n${board}\n\n${phaseLabel(room.game.phase, room.game.placedX, room.game.placedO)}\n` +
      (isPhase2 ? '> 🔀 Fase pindah dimulai! Ketik *dari ke* (misal: *1 5*)\n' : '') +
      `> Giliran: @${numOf(room.game.currentPlayer)}`,
      m.chat, { mentions: [room.game.currentPlayer] }
    )
    return true
  }
  if (room.game.phase === 2 && parts.length === 2) {
    const [from, to] = [parts[0] - 1, parts[1] - 1]
    const result = room.game.move(m.sender, from, to)
    if (result === 'wrong_turn') { await m.reply('Bukan giliranmu nih~ Sabar ya~ 💕'); return true }
    if (result === 'not_yours') { await m.reply('Itu bukan bidakmu~ Pilih bidakmu sendiri ya~ 🌸'); return true }
    if (result === 'occupied') { await m.reply('Posisi tujuan sudah ada bidaknya~ Cari yang kosong ya~ 🌸'); return true }
    if (result === 'invalid') { await m.reply('Angkanya harus 1-9 ya~ ✨'); return true }
    const board = renderBoard(room.game.board)
    const winner = room.game.winner
    if (winner) return handleWin(m, room, winner, board)
    if (room.game.isRepetitionDraw()) {
      await m.reply(`🤝 *SERI!*\n\n${board}\n\nWah~ posisinya berulang terus sampai 5x~ Seri aja deh! 😅💕`, m.chat, { mentions: [room.game.playerX, room.game.playerO] })
      rooms.delete(room.id)
      return true
    }
    await m.reply(
      `☆ *TIC TAC TOE V2* ★\n\n${board}\n\n${phaseLabel(2, 3, 3)}\n> Giliran: @${numOf(room.game.currentPlayer)}`,
      m.chat, { mentions: [room.game.currentPlayer] }
    )
    return true
  }
  return
}

handler.help = ['tictactoev2']
handler.tags = ['game']
handler.command = /^(tictactoev2|tttv2|xov2|tict)$/i

module.exports = handler
