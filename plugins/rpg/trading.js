// Migrated from plugins-foreign/rara-rewrite/rara-gameB-trading.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-trading.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-trading.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/trading.js — Market antar-pemain (sell/buy/list). Alias trading di-drop (bentrok). Listing disimpan di globalThis agar terbaca marketrpg.

// ── Store profil RPG bersama (dipakai semua file rara-gameB-*) ──
// Profil dibuat otomatis saat pertama dipakai (perilaku ensureRpg referensi:
// auto-create, bukan "daftar dulu"). Disimpan di global.db bila bot menyediakannya,
// fallback Map proses di globalThis.__raraGameB (dipakai smoke test).
const __mem = globalThis.__raraGameB || (globalThis.__raraGameB = new Map())
function freshRpg(name) {
  return { name: name || 'Petualang', level: 1, exp: 0, expNext: 100, gold: 100, gems: 0, tokens: 0, cash: 5000,
    hp: 100, maxHp: 100, mp: 50, maxMp: 50, energy: 100, maxEnergy: 100, atk: 10, def: 5, spd: 10,
    critRate: 5, job: 'novice', jobLevel: 1, jobExp: 0, skill: null, skills: [], location: 'desa',
    inventory: {}, storage: {}, achievements: [], party: [], guild: null, couple: null,
    buffs: [], debuffs: [], permBonus: 0, rebirthCount: 0, reincarnation: 0,
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, darkMode: false, build: null,
    lastWork: 0, lastBlackinvest: 0, lastArena: 0, lastBless: 0, lastKencan: 0, lastCook: 0, tools: {} }
}
function getRpg(m) { return getRpgBy(m.sender || m.chat, m.pushName) }
function getRpgBy(jid, name) {
  const id = String(jid || '')
  try {
    const u = globalThis.db?.data?.users?.[id]
    if (u) { if (!u.raraRpgB || typeof u.raraRpgB !== 'object') u.raraRpgB = freshRpg(name); return u.raraRpgB }
  } catch {}
  if (!__mem.has(id)) __mem.set(id, freshRpg(name))
  return __mem.get(id)
}
function hasRpg(jid) {
  const id = String(jid || '')
  try { const u = globalThis.db?.data?.users?.[id]; if (u) return !!u.raraRpgB } catch {}
  return __mem.has(id)
}
function addExp(p, n) {
  p.exp = (p.exp || 0) + n
  let ups = 0
  while (p.exp >= (p.expNext || 100)) { p.exp -= p.expNext; p.level = (p.level || 1) + 1; p.expNext = 100 + (p.level - 1) * 50; p.maxHp = (p.maxHp || 100) + 10; p.hp = p.maxHp; p.atk = (p.atk || 10) + 2; p.def = (p.def || 5) + 1; ups++ }
  return ups
}
function addGold(p, n) { p.gold = Math.max(0, (p.gold || 0) + n); return p.gold }
function addItem(p, id, n = 1) { p.inventory[id] = (p.inventory[id] || 0) + n; if (p.inventory[id] <= 0) delete p.inventory[id] }
function itemCount(p, id) { return p.inventory?.[id] || 0 }
function bar(cur, max, n = 10) { const f = Math.max(0, Math.min(n, Math.round((cur / Math.max(max, 1)) * n))); return '▰'.repeat(f) + '▱'.repeat(n - f) }
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID')
const fmtDur = (ms) => { ms = Math.max(0, ms); const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000); const s = Math.floor((ms % 60000) / 1000); return h ? `${h}j ${m}m` : m ? `${m}m ${s}d` : `${s}d` }
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const shortId = (jid) => String(jid || '').split('@')[0]

// Pasar antar-pemain bersama (dipakai trading + marketrpg): array di globalThis.
const __market = globalThis.__raraGameBMarket || (globalThis.__raraGameBMarket = [])

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const args = text ? text.split(/\s+/) : []
  const sub = (args[0] || '').toLowerCase()
  try {
    const rpg = getRpg(m)
    if (sub === 'sell' || sub === 'jual') {
      const itemName = (args[1] || '').toLowerCase()
      const price = parseInt(args[2] || '0', 10)
      if (!itemName || !price || price < 1) return m.reply(`Format: ${p}traderpg sell <item> <price>\n\nContoh: ${p}traderpg sell ironSword 1000`)
      const invKey = Object.keys(rpg.inventory || {}).find((k) => k.toLowerCase() === itemName)
      if (!invKey || itemCount(rpg, invKey) <= 0) return m.reply(`Item "${itemName}" tidak ada di inventory.`)
      addItem(rpg, invKey, -1)
      const itemNameCanon = invKey
      const id = __market.length + 1
      __market.push({ id, item: itemNameCanon, price, seller: m.sender || m.chat, sellerName: m.pushName || shortId(m.sender) })
      return m.reply(`✅ Item dipasang di market.\n\nItem: *${itemNameCanon}*\nPrice: *${price} gold*\nID listing: *${id}*\nLihat market: ${p}marketrpg`)
    }
    if (sub === 'buy' || sub === 'beli') {
      const id = parseInt(args[1] || '0', 10)
      if (!id) return m.reply(`Format: ${p}traderpg buy <id>\n\nCek ID: ${p}marketrpg`)
      const idx = __market.findIndex((l) => l.id === id)
      if (idx < 0) return m.reply(`Listing #${id} tidak ditemukan. Cek ID: ${p}marketrpg`)
      const listing = __market[idx]
      if ((rpg.gold || 0) < listing.price) return m.reply(`Gold tidak cukup. Harga: ${listing.price} gold, kamu punya ${rpg.gold}.`)
      rpg.gold -= listing.price
      const seller = getRpgBy(listing.seller, listing.sellerName)
      seller.gold = (seller.gold || 0) + listing.price
      addItem(rpg, listing.item, 1)
      __market.splice(idx, 1)
      return m.reply(`✅ Kamu membeli *${listing.item}* seharga ${listing.price} gold dari @${shortId(listing.seller)}.`)
    }
    if (!__market.length) return m.reply('🛒 Market RPG kosong.\n\nJual item: ' + p + 'traderpg sell <item> <harga>')
    const lines = __market.map((l) => `#${l.id} ${l.item} — ${l.price} gold (by ${shortId(l.seller)})`)
    return m.reply(`🛒 *MARKET RPG*\n${lines.join('\n')}\n\nBeli: ${p}traderpg buy <id> · Jual: ${p}traderpg sell <item> <harga>`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'rpgmarket',
  alias: ['rpgm', 'trad'],
  category: 'rpg',
  description: 'traderpg — jual/beli item di market RPG',
  usage: 'traderpg — jual/beli item di market RPG',
  isOwner: false
}


handler.command = ["rpgmarket", "traderpg", "rpgm", "trad"]
handler.help = ['traderpg — jual/beli item di market RPG']
handler.tags = ['rpg']

module.exports = handler