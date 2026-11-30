// lib/ekonomi.js — helper ekonomi bersama (Stage 8 Batch A, 2026-11-29)
// Adaptasi dari HITOSHIMD-V4 library/ekonomi.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7).
// PERUBAHAN PENTING dari sumber:
// - Sumber memakai store JSON TERPISAH (library/database/ekonomi.json) dengan
//   money/bank sendiri — paralel dengan DB target dan saldonya tidak akan cocok
//   dengan .saldo/.dompet/.bank target. Versi ini memakai global.db.data.users
//   (field money/bank yang sama dipakai game/RPG/bank target), mengikuti preseden
//   Stage 5 plugins/owner/ekonomi.js. TIDAK ada file ekonomi.json di target.
// - getUser TIDAK mengganti record user: hanya melengkapi field money/bank/
//   transaksi yang belum ada (default 0/[]), agar field lain (exp, limit, dsb)
//   tidak hilang.
// - TIDAK ada pajak/bunga di sini: bunga bank +1%/jam sudah ditangani
//   plugins/game/bank.js; pajak/bonus Shiraori TIDAK di-port.
// - leaderboard hanya menampilkan user dengan total (money+bank) > 0.
// Dipakai: plugins/game/kirimsaldo.js, plugins/game/kaya.js
// (dan logTransaksi dipakai plugins/game/kirim.js lewat helper lokal yang sama
//  formatnya: { teks, waktu } — lihat kirim.js).
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'

function fmt(n) {
  n = Math.floor(Number(n) || 0)
  return n.toLocaleString('id-ID')
}

function cleanJid(jid) {
  return (jid || '').toString().split(':')[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net'
}

function getUser(jid) {
  const users = global.db.data.users || (global.db.data.users = {})
  let u = users[jid]
  if (!u) {
    const clean = cleanJid(jid)
    u = users[clean]
    if (!u) {
      // Target belum punya record untuk JID ini (mis. penerima transfer yang
      // belum pernah chat): buat record minimal seperti owner/ekonomi.js.
      u = users[clean] = { money: 0, bank: 0 }
    }
  }
  if (typeof u.money !== 'number') u.money = 0
  if (typeof u.bank !== 'number') u.bank = 0
  if (!Array.isArray(u.transaksi)) u.transaksi = []
  return u
}

function logTransaksi(user, teks) {
  if (!user) return
  user.transaksi = user.transaksi || []
  user.transaksi.unshift({ teks, waktu: Date.now() })
  user.transaksi = user.transaksi.slice(0, 20)
}

function deposit(jid, amount) {
  amount = Math.floor(Number(amount) || 0)
  const u = getUser(jid)
  if (amount <= 0) return { success: false, message: 'Jumlah tidak valid.' }
  if (u.money < amount) return { success: false, message: 'Saldo cash tidak cukup.' }
  u.money -= amount
  u.bank += amount
  logTransaksi(u, `Nabung +Rp${fmt(amount)} ke bank`)
  return { success: true, message: `Berhasil menabung Rp${fmt(amount)}.`, user: u }
}

function withdraw(jid, amount) {
  amount = Math.floor(Number(amount) || 0)
  const u = getUser(jid)
  if (amount <= 0) return { success: false, message: 'Jumlah tidak valid.' }
  if (u.bank < amount) return { success: false, message: 'Saldo bank tidak cukup.' }
  u.bank -= amount
  u.money += amount
  logTransaksi(u, `Tarik +Rp${fmt(amount)} dari bank`)
  return { success: true, message: `Berhasil menarik Rp${fmt(amount)}.`, user: u }
}

function transfer(fromJid, toJid, amount) {
  amount = Math.floor(Number(amount) || 0)
  if (amount <= 0) return { success: false, message: 'Jumlah transfer tidak valid.' }
  const from = getUser(fromJid)
  if (from.money < amount) return { success: false, message: 'Saldo cash kamu tidak cukup.' }
  const to = getUser(toJid)
  from.money -= amount
  to.money += amount
  logTransaksi(from, `Transfer -Rp${fmt(amount)} ke ${cleanJid(toJid).split('@')[0]}`)
  logTransaksi(to, `Terima +Rp${fmt(amount)} dari ${cleanJid(fromJid).split('@')[0]}`)
  return { success: true, message: `Berhasil transfer Rp${fmt(amount)}.` }
}

function leaderboard(limit = 10) {
  const users = global.db.data.users || {}
  return Object.entries(users)
    .map(([jid, u]) => ({
      jid,
      total: (Number(u && u.money) || 0) + (Number(u && u.bank) || 0),
      money: Number(u && u.money) || 0,
      bank: Number(u && u.bank) || 0
    }))
    .filter((e) => e.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
}

module.exports = { fmt, cleanJid, getUser, logTransaksi, deposit, withdraw, transfer, leaderboard }
