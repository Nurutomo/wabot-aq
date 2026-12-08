// Migrated from plugins-foreign/rara-rewrite/rara-gameA-economy.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-economy.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-economy.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 911 casinorpg, 929 hilorpg, 899 auction, 922 escrowrpg, 931 investrpg,
//  940 rafflerpg, 909 honeymoon.
// Ditulis ulang dari nol untuk wabot-aq; state di u.rpg + Map in-memory per proses.
// Alias bentrok dgn target-commands.txt di-DROP: casino, hilo.
// Tanpa hook global; semua aksi lewat command eksplisit.
const fmt = (n) => Number(n || 0).toLocaleString('id-ID')
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const sidOf = (m) => m.sender || m.chat
function userOf(m) {
  const users = (global.db && global.db.data && global.db.data.users) || {}
  return users[sidOf(m)] || (users[sidOf(m)] = {})
}
function userByJid(jid) {
  const users = (global.db && global.db.data && global.db.data.users) || {}
  return users[jid] || (users[jid] = {})
}
function rpgOf(u) {
  if (!u.rpg) u.rpg = {}
  const r = u.rpg
  if (r.energy == null) r.energy = 100
  if (r.maxEnergy == null) r.maxEnergy = 100
  if (!r.inventory) r.inventory = {}
  if (!r.stats) r.stats = {}
  if (!r.location) r.location = 'Kota Awal'
  const now = Date.now()
  if (!r.lastRegen) r.lastRegen = now
  const gain = Math.floor((now - r.lastRegen) / 300000)
  if (gain > 0) { r.energy = Math.min(r.maxEnergy, r.energy + gain); r.lastRegen = now }
  return r
}
const money = (u) => Number(u.money || 0)
const addMoney = (u, n) => { u.money = Math.max(0, money(u) + n) }
const addExp = (u, n) => { u.exp = Number(u.exp || 0) + n }
const CDS = new Map()
function cdLeft(key, ms) {
  const t = CDS.get(key) || 0
  if (Date.now() < t) return Math.ceil((t - Date.now()) / 1000)
  CDS.set(key, Date.now() + ms)
  return 0
}
const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return h ? `${h}j ${m}m` : m ? `${m}m ${ss}d` : `${ss}d` }
const SLOTS = ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣']
const AUCTIONS = [
  { id: 'AUC-101', item: 'Cincin Emas', start: 1000, currentBid: 1000, bidder: null, seller: 'NPC' },
  { id: 'AUC-102', item: 'Pedang Kuno', start: 5000, currentBid: 5000, bidder: null, seller: 'NPC' },
  { id: 'AUC-103', item: 'Mahkota Perak', start: 3000, currentBid: 3000, bidder: null, seller: 'NPC' },
]
let AUC_SEQ = 104
const ESCROWS = [] // {from, to, amount, createdAt}
const DESTINATIONS = [
  { name: 'Bali', cost: 0, gold: 1500 }, { name: 'Lombok', cost: 0, gold: 1200 },
  { name: 'Raja Ampat', cost: 0, gold: 2500 }, { name: 'Yogyakarta', cost: 0, gold: 1000 },
  { name: 'Bandung', cost: 0, gold: 900 },
]

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'auc': 'auction', 'bula': 'bulanmadu', 'cas': 'casinorpg', 'esc': 'escrowrpg', 'hil': 'hilorpg', 'hon': 'honeymoon', 'hone': 'honeymoontrip', 'nvs': 'investasi', 'nvst': 'investrpg', 'raf': 'rafflerpg', 'slt': 'slotrpg', 'ting': 'tinggirendah', 'ttpn': 'titipan' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['casinorpg', 'slotrpg'].includes(command)) {
      const bet = parseInt(arg || '0', 10)
      if (!bet || bet < 100) return m.reply(`Minimal bet *100 gold*. Contoh: ${p}casinorpg 100`)
      if (bet > 5000) return m.reply('Maksimal bet *5000 gold* per putaran.')
      if (money(u) < bet) return m.reply(`Gold tidak cukup! Kamu punya *${fmt(money(u))} gold*, butuh *${fmt(bet)}*.`)
      const left = cdLeft('casino:' + sidOf(m), 5 * 1000)
      if (left) return m.reply(`Cooldown casino tersisa *${fmtDur(left)}*`)
      addMoney(u, -bet)
      const reels = [pick(SLOTS), pick(SLOTS), pick(SLOTS)]
      const shown = reels.join(' | ')
      if (reels[0] === reels[1] && reels[1] === reels[2]) {
        const mult = reels[0] === '7️⃣' ? 10 : reels[0] === '💎' ? 7 : 5
        const win = bet * mult
        addMoney(u, win); addExp(u, 40)
        return m.reply(`🎰 *CASINO SLOT*\n${shown}\n\n🎉 *JACKPOT!* 3x ${reels[0]} — x${mult}!\n+${fmt(win)} gold!`)
      }
      if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
        const win = bet * 2
        addMoney(u, win)
        return m.reply(`🎰 *CASINO SLOT*\n${shown}\n\n✨ Dua simbol sama! +${fmt(win)} gold (bet kembali x2).`)
      }
      return m.reply(`🎰 *CASINO SLOT*\n${shown}\n\n💀 Tidak ada yang cocok. -${fmt(bet)} gold.`)
    }
    if (['hilorpg', 'tinggirendah'].includes(command)) {
      const bet = parseInt(args[0] || '0', 10)
      const dir = (args[1] || '').toLowerCase()
      if (!bet || bet < 50) return m.reply(`Minimal bet *50 gold*. Contoh: ${p}hilorpg 100 high`)
      if (bet > 5000) return m.reply('Maksimal bet *5000 gold*.')
      if (!['high', 'low', 'tinggi', 'rendah'].includes(dir)) return m.reply(`Pilih *high* (tinggi) atau *low* (rendah). Contoh: ${p}hilorpg 100 high`)
      if (money(u) < bet) return m.reply(`Gold tidak cukup! Kamu punya *${fmt(money(u))}*, butuh *${fmt(bet)}*.`)
      const left = cdLeft('hilo:' + sidOf(m), 5 * 1000)
      if (left) return m.reply(`Cooldown tersisa *${fmtDur(left)}*`)
      const first = rnd(1, 13)
      const second = rnd(1, 13)
      const names = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }
      const nm = (v) => names[v] || String(v)
      const isHigh = dir === 'high' || dir === 'tinggi'
      if (second === first) return m.reply(`🃏 *HI-LO*\nKartu pertama: ${nm(first)} | Kartu kedua: ${nm(second)}\n\n🤝 SERI! Bet kembali.`)
      const win = isHigh ? second > first : second < first
      if (win) { addMoney(u, bet); addExp(u, 20); return m.reply(`🃏 *HI-LO*\nKartu pertama: ${nm(first)} | Kartu kedua: ${nm(second)}\nTebakan: ${isHigh ? 'HIGH ⬆️' : 'LOW ⬇️'}\n\n🏆 BENAR! +${fmt(bet)} gold`) }
      addMoney(u, -bet)
      return m.reply(`🃏 *HI-LO*\nKartu pertama: ${nm(first)} | Kartu kedua: ${nm(second)}\nTebakan: ${isHigh ? 'HIGH ⬆️' : 'LOW ⬇️'}\n\n💀 SALAH! -${fmt(bet)} gold`)
    }
    if (['auction', 'lelang'].includes(command)) {
      if (!arg || sub === 'list') {
        return m.reply(['🏛️ *RUMAH LELANG*', ...AUCTIONS.map((a) => `• [${a.id}] *${a.item}* — tawaran saat ini ${fmt(a.currentBid)} gold${a.bidder ? ' (oleh ' + a.bidder.split('@')[0] + ')' : ''} — penjual ${a.seller}`), '', `Tawar: ${p}auction bid <id> <jumlah>`, `Jual: ${p}auction sell <nama_item> <harga_awal>`].join('\n'))
      }
      if (sub === 'bid') {
        const id = (args[1] || '').toUpperCase()
        const amt = parseInt(args[2] || '0', 10)
        const a = AUCTIONS.find((x) => x.id === id)
        if (!a) return m.reply(`Lelang dengan ID "${id}" tidak ditemukan.`)
        if (!amt) return m.reply(`Format bid tidak valid! Contoh: ${p}auction bid AUC-101 6000`)
        if (amt <= a.currentBid) return m.reply(`Tawaran kamu (${fmt(amt)} Gold) harus lebih tinggi dari tawaran saat ini (${fmt(a.currentBid)} Gold)!`)
        if (money(u) < amt) return m.reply(`Gold kamu tidak cukup untuk menawar ${fmt(amt)} Gold! Gold kamu: ${fmt(money(u))} Gold`)
        if (a.bidder && a.bidder !== sidOf(m)) {
          const prev = userByJid(a.bidder)
          addMoney(prev, a.currentBid) // kembalikan dana penawar sebelumnya
        }
        addMoney(u, -amt)
        a.currentBid = amt; a.bidder = sidOf(m)
        return m.reply(`🔨 *TAWARAN DITERIMA!*\n[${a.id}] ${a.item} — tawaran kamu ${fmt(amt)} gold.\n(Dana ditahan sampai lelang selesai / ada yang menawar lebih tinggi.)`)
      }
      if (sub === 'sell') {
        const price = parseInt(args[args.length - 1] || '0', 10)
        const itemName = args.slice(1, -1).join(' ')
        if (!itemName || !price || price <= 0) return m.reply(`Format penjualan tidak valid! Contoh: ${p}auction sell Cincin Emas 1000`)
        const key = Object.keys(r.inventory).find((k) => k.toLowerCase() === itemName.toLowerCase() && (r.inventory[k] || 0) > 0)
        if (!key) return m.reply(`Kamu tidak punya item "${itemName}" di inventory.`)
        r.inventory[key] -= 1
        const id = 'AUC-' + (AUC_SEQ++)
        AUCTIONS.push({ id, item: key, start: price, currentBid: price, bidder: null, seller: sidOf(m) })
        return m.reply(`🏛️ *LELANG DIBUKA!*\n[${id}] ${key} — harga awal ${fmt(price)} gold.\nOrang lain bisa menawar dengan ${p}auction bid ${id} <jumlah>.`)
      }
      return m.reply(`Perintah tidak dikenali! Gunakan:\n• ${p}auction list\n• ${p}auction bid <id> <jumlah>\n• ${p}auction sell <item> <harga_awal>`)
    }
    if (['escrow', 'escrowrpg', 'titipan'].includes(command)) {
      if (!arg || sub === 'cek') {
        const mine = ESCROWS.filter((e) => e.from === sidOf(m) || e.to === sidOf(m))
        if (!mine.length) return m.reply('Tidak ada escrow aktif.')
        return m.reply(['🤝 *ESCROW AKTIF:*', ...mine.map((e, i) => `${i + 1}. ${fmt(e.amount)} gold — dari ${e.from.split('@')[0]} → ke ${e.to.split('@')[0]}${e.from === sidOf(m) ? ' (kamu pembuat — konfirmasi untuk cairkan)' : ''}`), '', `Cairkan: ${p}escrowrpg konfirmasi`, `Batalkan: ${p}escrowrpg batal`].join('\n'))
      }
      if (sub === 'buat') {
        const amt = parseInt(args[1] || '0', 10)
        const tj = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender)
        if (!amt || amt < 100) return m.reply('Minimal escrow 100 gold.')
        if (!tj) return m.reply(`Tag penerima: ${p}escrowrpg buat <jumlah> @user`)
        if (tj === sidOf(m)) return m.reply('Tidak bisa escrow ke diri sendiri.')
        if (money(u) < amt) return m.reply(`💰 Tidak cukup. Kamu punya ${fmt(money(u))}.`)
        addMoney(u, -amt)
        ESCROWS.push({ from: sidOf(m), to: tj, amount: amt, createdAt: Date.now() })
        return m.reply(`🤝 Escrow dibuat: ${fmt(amt)} gold untuk @${tj.split('@')[0]}. Ketik ${p}escrowrpg konfirmasi untuk cairkan.`)
      }
      if (sub === 'konfirmasi') {
        const idx = ESCROWS.findIndex((e) => e.from === sidOf(m))
        if (idx < 0) return m.reply('Tidak ada escrow pending.')
        const esc = ESCROWS.splice(idx, 1)[0]
        const recv = userByJid(esc.to)
        addMoney(recv, esc.amount)
        return m.reply(`✅ Escrow ${fmt(esc.amount)} gold cair ke @${esc.to.split('@')[0]}.`)
      }
      if (sub === 'batal') {
        const idx = ESCROWS.findIndex((e) => e.from === sidOf(m))
        if (idx < 0) return m.reply('Tidak ada escrow pending.')
        const esc = ESCROWS.splice(idx, 1)[0]
        addMoney(u, esc.amount)
        return m.reply(`❌ Escrow ${fmt(esc.amount)} gold dibatalkan. Dana kembali ke kamu.`)
      }
      return m.reply(`🤝 *ESCROW (Titipan Aman)*\n${p}escrowrpg buat <jumlah> @user → tahan dana\n${p}escrowrpg cek → lihat escrow aktif\n${p}escrowrpg konfirmasi → cairkan ke penerima\n${p}escrowrpg batal → batalkan & kembalikan dana`)
    }
    if (['invest', 'investasi', 'investrpg'].includes(command)) {
      if (r.invest && Date.now() >= r.invest.maturesAt) {
        const inv = r.invest
        r.invest = null
        const ret = Math.round(inv.amount * inv.rate)
        addMoney(u, ret)
        return m.reply(`📈 *INVESTASI MATANG!*\nModal: ${fmt(inv.amount)} gold\nReturn: ${Math.round(inv.rate * 100)}% → +${fmt(ret)} gold${ret < inv.amount ? ' (rugi — pasar sedang turun)' : ''}`)
      }
      if (!arg) {
        if (r.invest) {
          const left = Math.max(0, r.invest.maturesAt - Date.now())
          return m.reply(`📈 *INVESTASI BERJALAN*\nModal: ${fmt(r.invest.amount)} gold\nMatang dalam: ${fmtDur(Math.floor(left / 1000))}\nReturn acak 80-120% saat matang.`)
        }
        return m.reply(`📈 *INVESTASI*\nInvestasi gold — return 80-120% dalam 1 jam (risk: bisa rugi).\nMin 100, maks 100.000 gold.\nContoh: ${p}invest 1000`)
      }
      const amt = parseInt(arg || '0', 10)
      if (!amt || amt < 100) return m.reply('Minimal invest *100 gold*.')
      if (amt > 100000) return m.reply('Maksimal invest *100.000 gold* per investasi.')
      if (r.invest) return m.reply(`Masih ada investasi berjalan. Ketik ${p}investrpg untuk cek status.`)
      if (money(u) < amt) return m.reply(`Gold tidak cukup! Kamu punya *${fmt(money(u))}*, butuh *${fmt(amt)}*.`)
      addMoney(u, -amt)
      r.invest = { amount: amt, rate: 0.8 + Math.random() * 0.4, maturesAt: Date.now() + 3600000 }
      return m.reply(`📈 Investasi ${fmt(amt)} gold dimulai!\nMatang dalam 1 jam, return 80-120%.\nCek: ${p}investrpg`)
    }
    if (['lotere', 'raffle', 'rafflerpg'].includes(command)) {
      if (!global.__raffle) global.__raffle = { tickets: [], pool: 0 }
      const R = global.__raffle
      if (sub === 'buy' || sub === 'beli') {
        const price = 1000
        if (money(u) < price) return m.reply(`Gold tidak cukup! Tiket harga *${fmt(price)}*, kamu punya *${fmt(money(u))}*.`)
        const left = cdLeft('raffle:' + sidOf(m), 5 * 60 * 1000)
        if (left) return m.reply(`Cooldown raffle tersisa *${fmtDur(left)}*`)
        addMoney(u, -price)
        R.tickets.push(sidOf(m)); R.pool += price
        if (R.tickets.length >= 10) {
          const winner = pick(R.tickets)
          const jackpot = Math.round(R.pool * 0.8)
          const wu = userByJid(winner)
          addMoney(wu, jackpot)
          const myWin = winner === sidOf(m)
          R.tickets = []; R.pool = 0
          return m.reply(`🎟️ Tiket dibeli! (total tiket: 10 — UNDIAN!)\n\n🎉 *PEMENANG LOTERE:* @${winner.split('@')[0]} memenangkan jackpot *${fmt(jackpot)} gold*!${myWin ? '\nSelamat, itu KAMU! 🎊' : ''}`)
        }
        return m.reply(`🎟️ Tiket lotere dibeli! (${fmt(price)} gold)\nTiket terjual: ${R.tickets.length}/10 — undian saat 10 tiket terjual.\nJackpot saat ini: ${fmt(Math.round(R.pool * 0.8))} gold`)
      }
      if (sub === 'cek' || sub === 'info') {
        const mine = R.tickets.filter((t) => t === sidOf(m)).length
        return m.reply(`🎟️ *LOTERE*\nTiket kamu: ${mine}\nTotal tiket terjual: ${R.tickets.length}/10\nJackpot: ${fmt(Math.round(R.pool * 0.8))} gold (hingga 50.000)\nBeli: ${p}raffle buy (1000 gold/tiket)`)
      }
      return m.reply(`Gunakan ${p}rafflerpg buy atau ${p}rafflerpg cek`)
    }
    if (['bulanmadu', 'honeymoon', 'honeymoontrip'].includes(command)) {
      if (!r.partner) return m.reply(`💔 Kamu belum punya pasangan.\nBulan madu khusus untuk yang sudah menikah di RPG. Cari pasangan dulu, lalu coba lagi!`)
      const month = new Date().toISOString().slice(0, 7)
      if (r.honeymoonMonth === month) return m.reply('Bulan madu hanya bisa sekali sebulan. Bulan depan lagi ya! 🌙')
      const dest = pick(DESTINATIONS)
      r.honeymoonMonth = month
      addMoney(u, dest.gold); addExp(u, 150)
      return m.reply(`🌙 *BULAN MADU* — ${dest.name}!\nBersama pasangan tercinta, liburan romantis sebulan sekali.\nHadiah: +${fmt(dest.gold)} gold, +150 EXP\n\nYah gagal kak, coba lagi 😩 — eh, berhasil! Selamat berbulan madu! 💕`)
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpgeconomy',
  alias: ['slotrpg', 'tinggirendah', 'lelang', 'escrowrpg', 'titipan', 'investasi', 'investrpg', 'lotere', 'raffle', 'rafflerpg', 'bulanmadu', 'honeymoon', 'honeymoontrip', 'cas', 'slt', 'hil', 'ting', 'auc', 'esc', 'ttpn', 'nvs', 'nvst', 'raf', 'bula', 'hon', 'hone'],
  category: 'rpg',
  description: 'RPG ekonomi: casino slot, hi-lo, lelang, escrow, investasi, lotere, bulan madu',
  usage: '.casinorpg <bet> | .hilorpg <bet> <high|low> | .auction list | .escrowrpg buat <jumlah> @user | .invest <jumlah> | .raffle buy',
}
handler.command = ['casinorpg', 'slotrpg', 'hilorpg', 'tinggirendah', 'auction', 'lelang', 'escrow', 'escrowrpg', 'titipan', 'invest', 'investasi', 'investrpg', 'lotere', 'raffle', 'rafflerpg', 'bulanmadu', 'honeymoon', 'honeymoontrip', 'auc', 'bula', 'cas', 'esc', 'hil', 'hon', 'hone', 'nvs', 'nvst', 'raf', 'slt', 'ting', 'ttpn']
handler.help = ['casinorpg', 'hilorpg', 'auction', 'escrow', 'invest', 'raffle', 'honeymoon']
handler.tags = ['rpg']
module.exports = handler