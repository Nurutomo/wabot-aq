// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/blackjack.js
// Perubahan: Logika kartu murni (newDeck/handValue/settle/dll) disalin dari src/lib/blackjack.js sumber; tombol lib/interactive.js + lib/richgame.js tidak ada di target, diganti teks (.bj hit/stand/double).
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

const SUITS = ['♠️', '♥️', '♦️', '♣️']
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
function newDeck() {
  const deck = []
  for (let d = 0; d < 4; d++) for (const s of SUITS) for (const r of RANKS) deck.push({ r, s })
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
  return deck
}
function handValue(cards) {
  let total = 0, aces = 0
  for (const c of cards) {
    if (c.r === 'A') { aces++; total += 11 } else total += ['J', 'Q', 'K'].includes(c.r) ? 10 : Number(c.r)
  }
  while (total > 21 && aces > 0) { total -= 10; aces-- }
  return total
}
const isNatural = (cards) => cards.length === 2 && handValue(cards) === 21
const show = (cards) => cards.map((c) => `${c.r}${c.s}`).join(' ')
function dealerPlay(deck, dealer) { while (handValue(dealer) < 17) dealer.push(deck.pop()); return dealer }
function settle(player, dealer, bet) {
  const p = handValue(player), d = handValue(dealer)
  if (p > 21) return { outcome: 'bust', payout: 0 }
  if (isNatural(player) && !isNatural(dealer)) return { outcome: 'blackjack', payout: bet + Math.floor(bet * 1.5) }
  if (isNatural(dealer) && !isNatural(player)) return { outcome: 'lose', payout: 0 }
  if (d > 21 || p > d) return { outcome: 'win', payout: bet * 2 }
  if (p === d) return { outcome: 'push', payout: bet }
  return { outcome: 'lose', payout: 0 }
}
const sessions = new Map() // chat|user -> { deck, player, dealer, bet, initialBet, doubled, exp }
const key = (from, sender) => `${from}:${String(sender).split('@')[0].split(':')[0]}`
const LABEL = { blackjack: '🃏 BLACKJACK! Bayaran 3:2', win: '🎉 Kamu menang!', push: '🤝 Seri, taruhan dikembalikan.', lose: '💀 Bandar menang.', bust: '💥 Bust! Total lebih dari 21.' }
function board(s, reveal) {
  const dealerLine = reveal ? `Bandar : ${show(s.dealer)}  (${handValue(s.dealer)})` : `Bandar : ${show([s.dealer[0]])} 🂠`
  return ['🃏 *BLACKJACK*', `Taruhan: ${rp(s.bet)}`, '', dealerLine, `Kamu   : ${show(s.player)}  (${handValue(s.player)})`].join('\n')
}
function finish(m, s, forced) {
  if (!forced && handValue(s.player) <= 21) dealerPlay(s.deck, s.dealer)
  const { outcome, payout } = settle(s.player, s.dealer, s.bet)
  sessions.delete(key(m.chat, m.sender))
  const u = global.db.data.users[m.sender]
  u.money += payout
  const net = payout - s.bet
  const delta = net > 0 ? `+${rp(net)}` : net < 0 ? `-${rp(-net)}` : 'impas'
  return m.reply(`${board(s, true)}\n\n${LABEL[outcome]}\nHasil: ${delta}\nMoney: ${rp(u.money)}`)
}
function prompt(m, s) {
  return m.reply(board(s, false) + `\n\n🃏 Hit: ${'.bj hit'} • ✋ Stand: ${'.bj stand'}${s.player.length === 2 && !s.doubled ? ' • ⏫ Double: .bj double' : ''}`)
}
let handler = async (m, { args, usedPrefix }) => {
  const k = key(m.chat, m.sender)
  const sub = (args[0] || '').toLowerCase()
  const s = sessions.get(k)
  if (['hit', 'stand', 'double'].includes(sub)) {
    if (!s) return m.reply(`Tidak ada permainan aktif. Mulai dengan ${usedPrefix}bj <taruhan>`)
    const u = global.db.data.users[m.sender]
    if (sub === 'hit') {
      s.player.push(s.deck.pop())
      const total = handValue(s.player)
      if (total > 21 || total === 21) return finish(m, s)
      return prompt(m, s)
    }
    if (sub === 'stand') return finish(m, s)
    if (s.player.length !== 2 || s.doubled) return m.reply('Double hanya bisa di kartu pertama.')
    if (u.money < s.bet) return m.reply(`Money tidak cukup untuk double. Money: ${rp(u.money)}`)
    u.money -= s.bet
    s.bet *= 2
    s.doubled = true
    s.player.push(s.deck.pop())
    return finish(m, s)
  }
  if (s) return prompt(m, s)
  const u = global.db.data.users[m.sender]
  const bet = parseAmount(args[0], u.money)
  if (!bet || bet < 1000) return m.reply(`Masukkan taruhan (minimal Rp1.000).\nContoh: ${usedPrefix}bj 5000`)
  if (bet > u.money) return m.reply(`Uangmu kurang. Saldo: ${rp(u.money)}`)
  u.money -= bet
  const deck = newDeck()
  const state = { deck, player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()], bet, initialBet: bet, doubled: false }
  sessions.set(k, state)
  if (isNatural(state.player) || isNatural(state.dealer)) return finish(m, state, true)
  await prompt(m, state)
}
handler.help = ['blackjack']
handler.tags = ['game']
handler.command = /^(bj|blackjack|blc)$/i
module.exports = handler
