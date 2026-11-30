// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-wheel.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-wheel.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-wheel.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: wheelroulette (plugins/smart/wheelroulette.js) — roda
// putar berhadiah: spin butuh koin, hadiah acak berdasar bobot, ada jackpot,
// lihat rates/stats/winners. Koin disimpan per user di global.db bot
// (saldo awal 100, bukan uang bot) — ditulis dari nol.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const SPIN_COST = 10
const START_COINS = 100
const PRIZES = [
  { name: '🎁 Hadiah Kecil', coins: 5, weight: 30 },
  { name: '🍀 Hadiah Sedang', coins: 15, weight: 25 },
  { name: '💎 Hadiah Besar', coins: 30, weight: 15 },
  { name: '⭐ Hadiah Spesial', coins: 50, weight: 8 },
  { name: '💀 Zonk', coins: 0, weight: 20 },
  { name: '🎰 JACKPOT', coins: 200, weight: 2 }
]

const config = {
  name: 'wheelroulette',
  alias: ['wheelroulette', 'whe'],
  category: 'other',
  description: 'Roda putar berhadiah (spin 10 koin)',
  usage: '.wheelroulette | .wheelroulette spin | .wheelroulette rates | .wheelroulette stats | .wheelroulette winners'
}
function coinsOf(box, jid) {
  if (typeof box.coins[jid] !== 'number') box.coins[jid] = START_COINS
  return box.coins[jid]
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.wheel) s.wheel = { coins: {}, spins: 0, totalWon: 0, jackpotWinners: [] }
  const box = s.wheel
  const sub = (text.split(' ')[0] || '').toLowerCase()
  const HELP = '🎡 *Wheel Roulette*\n\nSaldo kamu: ' + coinsOf(box, m.sender) + ' coins (awal: ' + START_COINS + ')\nBiaya spin: ' + SPIN_COST + ' coins\n\n' + p + 'wheelroulette spin — putar roda\n' + p + 'wheelroulette rates — peluang hadiah\n' + p + 'wheelroulette stats — statistik\n' + p + 'wheelroulette winners — pemenang jackpot'

  if (!sub || sub === 'spin') {
    const bal = coinsOf(box, m.sender)
    if (bal < SPIN_COST) return m.reply('🎡 *Wheel Roulette*\n\nCoin tidak cukup!\nButuh: ' + SPIN_COST + ' coins\nCoin kamu: ' + bal)
    box.coins[m.sender] = bal - SPIN_COST
    const total = PRIZES.reduce((a, x) => a + x.weight, 0)
    let r = Math.random() * total
    let prize = PRIZES[PRIZES.length - 1]
    for (const pr of PRIZES) { r -= pr.weight; if (r <= 0) { prize = pr; break } }
    box.coins[m.sender] += prize.coins
    box.spins++
    box.totalWon += prize.coins
    let extra = ''
    if (prize.name.includes('JACKPOT')) {
      box.jackpotWinners.push({ user: m.sender, amount: prize.coins, ts: Date.now() })
      extra = '\n\n🎉 *JACKPOT!* Selamat @' + phone(m.sender) + '!'
    }
    saveDb()
    return m.reply('🎡 *Wheel Roulette*\n\nRoda berhenti di: *' + prize.name + '*\nHadiah: +' + prize.coins + ' coins\nSaldo sekarang: ' + box.coins[m.sender] + ' coins' + extra, { mentions: [m.sender] })
  }

  if (sub === 'rates') {
    const total = PRIZES.reduce((a, x) => a + x.weight, 0)
    const lines = PRIZES.map((x) => x.name + ' — +' + x.coins + ' coins (' + ((x.weight / total) * 100).toFixed(0) + '%)')
    return m.reply('🎡 *Wheel Roulette Rates*\n\nBiaya spin: ' + SPIN_COST + ' coins\n\n' + lines.join('\n'))
  }

  if (sub === 'stats') {
    return m.reply('🎡 *Wheel Roulette Stats*\n\nTotal spin: ' + box.spins + '\nTotal hadiah dibagikan: ' + box.totalWon + ' coins\nSaldo kamu: ' + coinsOf(box, m.sender) + ' coins\nPemenang jackpot: ' + box.jackpotWinners.length)
  }

  if (sub === 'winners') {
    if (!box.jackpotWinners.length) return m.reply('🎡 *Wheel Roulette*\n\nBelum ada jackpot winner.')
    const list = box.jackpotWinners.slice(-5).reverse().map((w, i) => (i + 1) + '. @' + phone(w.user) + ' - ' + w.amount + ' coins (' + new Date(w.ts).toLocaleDateString('id-ID') + ')').join('\n')
    return m.reply('🎡 *Wheel Roulette - Jackpot Winners*\n\n' + list, { mentions: box.jackpotWinners.slice(-5).map((w) => w.user) })
  }

  return m.reply(HELP)
}

handler.command = ['wheelroulette', 'whe']
handler.help = ['wheelroulette spin', 'wheelroulette rates', 'wheelroulette stats', 'wheelroulette winners']
handler.tags = ['other']
module.exports = handler