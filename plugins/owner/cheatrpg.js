// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-cheatrpg.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-cheatrpg.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-cheatrpg.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Cheat RPG owner: tambah exp/koin/level/limit user (owner only)

function digitsOf(jid) { return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
function findUserKey(num) {
  const users = global.db?.data?.users || {}
  for (const key of Object.keys(users)) { if (digitsOf(key) === num) return key }
  return null
}
const FIELDS = { exp: 'exp', koin: 'koin', coin: 'koin', level: 'level', limit: 'limit', money: 'koin' }
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [numRaw, fieldRaw, amtRaw] = raw.split(/\s+/)
  try {
    if (!numRaw || !fieldRaw || !amtRaw) {
      return m.reply(`Pakai: ${usedPrefix}cheat <nomor> <exp|koin|level|limit> <jumlah>\nContoh: ${usedPrefix}cheat 6281234567890 exp 1000\nMaks 999.999 sekali jalan.`)
    }
    if (!global.db?.data?.users) return m.reply('Database bot tidak tersedia.')
    const num = normNum(numRaw)
    const field = FIELDS[(fieldRaw || '').toLowerCase()]
    const amount = parseInt(amtRaw, 10)
    if (!num || num.length < 10 || !field || !amount || Math.abs(amount) > 999999) {
      return m.reply('Argumen tidak valid. Nomor, field (exp/koin/level/limit), jumlah maks 999.999.')
    }
    let key = findUserKey(num)
    if (!key) { key = num + '@s.whatsapp.net'; global.db.data.users[key] = { exp: 0, koin: 0, level: 1, limit: 0 } }
    const u = global.db.data.users[key]
    u[field] = Math.max(0, (u[field] || 0) + amount)
    if (typeof global.db.write === 'function') { try { await global.db.write() } catch {} }
    return m.reply(`✅ Cheat: ${field} ${num} ${amount > 0 ? '+' : ''}${amount} → sekarang ${u[field]}.`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'cheatrpg',
  alias: ["cheat", "chea"],
  category: 'owner',
  description: 'Cheat RPG owner: tambah exp/koin/level/limit user (owner only)',
  usage: '.cheat <nomor> <exp|koin|level|limit> <jumlah>',
  isOwner: true,
}
handler.command = ["cheatrpg", "cheat", "chea"]
handler.help = ["cheat <nomor> <exp|koin|level|limit> <jumlah>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler