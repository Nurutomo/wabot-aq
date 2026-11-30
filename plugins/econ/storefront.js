// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-store.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-store.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-store.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi:
//  - payment (katalog/orderbot): katalog layanan bot (sewa, premium, topup,
//    donasi). Harga & nomor pembayaran Rara TIDAK disalin (data bisnis
//    pemilik lain); di sini katalog generik tanpa harga — harga & cara order
//    lewat owner bot ini.
//  - dailyuser: klaim hadiah harian 24 jam + streak (Exp, Koin, Gold, Gems,
//    Diamonds, Potion). Disimpan lokal di memori proses (globalThis.__raraB2);
//    tidak menyentuh database bot. Alias 'daily' TIDAK dipakai: sudah ada
//    di plugin lama (target-commands).
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const OWNER_WA = (global.owner && global.owner[0]) || ''

function storeB2 () {
  if (!globalThis.__raraB2) globalThis.__raraB2 = {}
  const s = globalThis.__raraB2
  if (!s.daily) s.daily = new Map() // sender -> {last, streak, level, exp, koin, gold, gems, diamonds, potion}
  return s
}

function fmtNum (n) {
  return Number(n || 0).toLocaleString('id-ID')
}

function fmtLeft (ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return `${h} jam ${m} mnt ${ss} dtk`
}

const DAILY_CD = 24 * 60 * 60 * 1000

const config = {
  name: 'payment',
  alias: ['katalog', 'orderbot', 'dailyuser', 'paym', 'ktl', 'or', 'dail'],
  category: 'store',
  description: 'Katalog layanan bot dan klaim hadiah harian',
  usage: '.payment'
}

async function handler (m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'dail': 'dailyuser', 'ktl': 'katalog', 'or': 'orderbot', 'paym': 'payment' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)

  if (cmd === 'dailyuser') {
    const s = storeB2()
    const now = Date.now()
    const rec = s.daily.get(m.sender) || { last: 0, streak: 0, level: 1, exp: 0, koin: 0, gold: 0, gems: 0, diamonds: 0, potion: 0 }
    if (now - rec.last < DAILY_CD) {
      const left = rec.last + DAILY_CD - now
      return m.reply(`⏳ *Sabar ya, cooldown nih!*\nUdah klaim hari ini 👀\n\n🕒 *${fmtLeft(left)}* lagi — besok klaim lagi ya.`)
    }
    const streak = rec.streak + 1
    const mult = 1 + Math.min(streak * 0.1, 2)
    const expR = Math.floor((Math.random() * 5000 + 1000) * mult)
    const koinR = Math.floor((Math.random() * 10000 + 5000) * mult)
    const goldR = Math.floor((Math.random() * 300 + 100) * mult)
    let gemsR = 0
    let diaR = 0
    const roll = Math.random()
    if (roll < 0.03) { diaR = Math.floor(Math.random() * 2) + 1; gemsR = Math.floor(Math.random() * 5) + 3 } else if (roll < 0.15) { gemsR = Math.floor(Math.random() * 3) + 1 }
    const potionR = Math.floor(Math.random() * 3) + 1
    rec.last = now
    rec.streak = streak
    rec.exp += expR
    rec.koin += koinR
    rec.gold += goldR
    rec.gems += gemsR
    rec.diamonds += diaR
    rec.potion += potionR
    // level naik tiap 1000 exp akumulasi (sederhana, lokal)
    rec.level = 1 + Math.floor(rec.exp / 1000)
    s.daily.set(m.sender, rec)
    const greet = new Date().getHours() < 11 ? 'Selamat pagi' : new Date().getHours() < 15 ? 'Selamat siang' : new Date().getHours() < 19 ? 'Selamat sore' : 'Selamat malam'
    let txt = `*${greet}!* 👋\nStreak: *${streak} hari*\n`
    if (mult > 1) txt += `Bonus Streak: *${Math.round(mult * 100) / 100}x*\n`
    txt += '\n「 Hadiah 」\n'
    txt += `Exp: *+${fmtNum(expR)}*\n`
    txt += `Koin: *+${fmtNum(koinR)}*\n`
    txt += `Gold: *+${fmtNum(goldR)}*\n`
    if (gemsR > 0) txt += `Gems: *+${gemsR}*\n`
    if (diaR > 0) txt += `Diamonds: *+${diaR}*\n`
    txt += `Potion: *+${potionR}*\n\nBesok klaim lagi ya, jangan sampai putus streak-nya!`
    return m.reply(txt)
  }

  // payment / katalog / orderbot — katalog generik tanpa harga
  const sub = (q || '').toLowerCase()
  const head = '🛒 *Katalog Layanan Bot*\n\n'
  const foot = `\nHarga & cara order: hubungi owner\nwa.me/${OWNER_WA}\n\nKetik .qris untuk minta QRIS pembayaran ke owner.`
  if (sub === 'sewa' || sub === '1') {
    return m.reply(head + '「 1. Sewa Bot 」\n\n• Bot aktif di grup kamu\n• Semua fitur standar bot\n• Bantuan setting awal\n\nPaket: Harian / Mingguan / Bulanan / Tahunan / Permanen' + foot)
  }
  if (sub === 'premium' || sub === '2') {
    return m.reply(head + '「 2. Beli Premium 」\n\n• Akses fitur premium (termasuk NSFW & AI prioritas)\n• Limit lebih besar\n• Tanpa iklan/cooldown ketat' + foot)
  }
  if (sub === 'topup' || sub === '3') {
    return m.reply(head + '「 3. Topup Limit 」\n\n• Tambah limit fitur harian\n• Berlaku untuk semua fitur ber-limit' + foot)
  }
  if (sub === 'donasi' || sub === '4') {
    return m.reply(head + '「 4. Donasi 」\n\n• Dukung pengembangan bot\n• Donasi sukarela, berapa pun berarti' + foot)
  }
  return m.reply(
    head +
    '1️⃣ *Sewa Bot* — bot aktif di grup kamu\n   Lihat: ' + prefix + 'payment sewa\n\n' +
    '2️⃣ *Beli Premium* — fitur premium & limit besar\n   Lihat: ' + prefix + 'payment premium\n\n' +
    '3️⃣ *Topup Limit* — tambah limit fitur\n   Lihat: ' + prefix + 'payment topup\n\n' +
    '4️⃣ *Donasi* — dukung pengembangan bot\n   Lihat: ' + prefix + 'payment donasi' +
    foot
  )
}

handler.command = ['payment', 'katalog', 'orderbot', 'dailyuser', 'dail', 'ktl', 'or', 'paym']
handler.help = ['payment', 'payment <sewa|premium|topup|donasi>', 'dailyuser']
handler.tags = ['store']

module.exports = handler