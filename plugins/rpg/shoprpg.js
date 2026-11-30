// Migrated from plugins-foreign/rara-rewrite/rara-gameB-shoprpg.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-shoprpg.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-shoprpg.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/shoprpg.js — Toko RPG 13 item (harga sama dengan referensi). Jual kembali 50% harga (aturan sendiri, dicatat).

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

const SHOP_ITEMS = [
  { id: 'hpPotion', name: 'Ramuan HP', price: 50, type: 'consumable' },
  { id: 'mpPotion', name: 'Ramuan MP', price: 50, type: 'consumable' },
  { id: 'energyDrink', name: 'Minuman Energi', price: 30, type: 'consumable' },
  { id: 'bread', name: 'Roti', price: 10, type: 'consumable' },
  { id: 'cookedMeat', name: 'Steak', price: 25, type: 'consumable' },
  { id: 'luckyCharm', name: 'Jimat Keberuntungan', price: 100, type: 'consumable' },
  { id: 'woodenSword', name: 'Pedang Kayu', price: 50, type: 'weapon' },
  { id: 'ironSword', name: 'Pedang Besi', price: 150, type: 'weapon' },
  { id: 'leatherArmor', name: 'Baju Kulit', price: 80, type: 'armor' },
  { id: 'ironArmor', name: 'Baju Besi', price: 200, type: 'armor' },
  { id: 'leatherCap', name: 'Topi Kulit', price: 30, type: 'helmet' },
  { id: 'leatherBoots', name: 'Sepatu Kulit', price: 30, type: 'boots' },
  { id: 'dungeonKey', name: 'Kunci Dungeon', price: 200, type: 'key' }
]
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const args = text ? text.split(/\s+/) : []
  const sub = (args[0] || '').toLowerCase()
  try {
    const rpg = getRpg(m)
    const show = (type) => {
      const items = SHOP_ITEMS.filter((i) => !type || i.type === type)
      return items.map((i) => `${i.name} — *${i.price} gold* (${i.id})`).join('\n')
    }
    if (!sub || sub === 'list') {
      return m.reply(`🛒 *TOKO RPG*\n\n💰 Gold kamu: *${rpg.gold}*\n\n📦 *consumable*\n${show('consumable')}\n\n⚔️ *equipment*\n${show('weapon')}\n${show('armor')}\n${show('helmet')}\n${show('boots')}\n\n🔑 *key*\n${show('key')}\n\nBeli: ${p}shoprpg beli <id> [jumlah] · Jual: ${p}shoprpg jual <id> [jumlah]`)
    }
    if (sub === 'beli' || sub === 'buy') {
      const id = (args[1] || '').toLowerCase()
      const qty = Math.max(1, parseInt(args[2] || '1', 10) || 1)
      const item = SHOP_ITEMS.find((i) => i.id.toLowerCase() === id)
      if (!item) return m.reply(`Item *${id}* tidak ada di toko. Ketik ${p}shoprpg untuk daftar.`)
      const total = item.price * qty
      if ((rpg.gold || 0) < total) return m.reply(`Gold tidak cukup. Butuh ${total} gold, kamu punya ${rpg.gold}.`)
      rpg.gold -= total
      addItem(rpg, item.id, qty)
      return m.reply(`✅ Kamu membeli ${qty}x *${item.name}* seharga ${total} gold.`)
    }
    if (sub === 'jual' || sub === 'sell') {
      const id = (args[1] || '').toLowerCase()
      const qty = Math.max(1, parseInt(args[2] || '1', 10) || 1)
      const item = SHOP_ITEMS.find((i) => i.id.toLowerCase() === id)
      if (!item) return m.reply(`Item *${id}* tidak bisa dijual di toko ini.`)
      if (itemCount(rpg, item.id) < qty) return m.reply(`Kamu tidak punya ${qty}x ${item.name}.`)
      const total = Math.floor(item.price / 2) * qty
      addItem(rpg, item.id, -qty)
      rpg.gold = (rpg.gold || 0) + total
      return m.reply(`✅ Kamu menjual ${qty}x *${item.name}* seharga ${total} gold.`)
    }
    return m.reply(`Subcommand tidak dikenal: ${sub}\nKetik ${p}shoprpg untuk daftar toko.`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'shoprpg',
  alias: ['shpr'],
  category: 'rpg',
  description: 'shoprpg — toko RPG (beli/jual item)',
  usage: 'shoprpg — toko RPG (beli/jual item)',
  isOwner: false
}


handler.command = ["shoprpg", "shpr"]
handler.help = ['shoprpg — toko RPG (beli/jual item)']
handler.tags = ['rpg']

module.exports = handler