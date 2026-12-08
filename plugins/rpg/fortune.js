// Migrated from plugins-foreign/rara-rewrite/rara-gameB-fortune.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-fortune.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-fortune.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/fortune.js — Roda fortuna 8 hadiah berbobot (nilai & bobot sama dengan referensi). Mata uang virtual saja.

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

const SPIN_COST = 100
const PRIZES = [
  { name: '500 Gold', type: 'gold', amount: 500, weight: 20, icon: '🪙' },
  { name: '100 Gold', type: 'gold', amount: 100, weight: 30, icon: '💰' },
  { name: '50 Energi', type: 'energi', amount: 50, weight: 15, icon: '⚡' },
  { name: '1 Diamond', type: 'diamond', amount: 1, weight: 5, icon: '💎' },
  { name: '1000 Gold', type: 'gold', amount: 1000, weight: 10, icon: '💵' },
  { name: '10 EXP', type: 'exp', amount: 10, weight: 15, icon: '⭐' },
  { name: 'JACKPOT 5000 Gold', type: 'gold', amount: 5000, weight: 2, icon: '🎉' },
  { name: 'ZONK (Zonk)', type: 'none', amount: 0, weight: 3, icon: '💀' }
]
async function handler(m, ctx = {}) {
  try {
    const rpg = getRpg(m)
    if ((rpg.gold || 0) < SPIN_COST) return m.reply(`Gold kamu tidak cukup untuk memutar Fortune Wheel!\n\nBiaya Spin: ${SPIN_COST} Gold | Gold Kamu: ${rpg.gold} Gold`)
    rpg.gold -= SPIN_COST
    const total = PRIZES.reduce((s, pr) => s + pr.weight, 0)
    let roll = Math.random() * total
    let result = PRIZES[PRIZES.length - 1]
    for (const pr of PRIZES) { roll -= pr.weight; if (roll <= 0) { result = pr; break } }
    if (result.type === 'gold') rpg.gold = (rpg.gold || 0) + result.amount
    if (result.type === 'energi') rpg.energy = Math.min(rpg.maxEnergy, (rpg.energy || 0) + result.amount)
    if (result.type === 'diamond') rpg.gems = (rpg.gems || 0) + result.amount
    if (result.type === 'exp') addExp(rpg, result.amount)
    const title = result.name.startsWith('JACKPOT') ? '🎊 *JACKPOT!*' : result.type === 'none' ? '💀 *ZONK!*' : '🎡 *REZEKI NOMPLOK!*'
    return m.reply(`${title}\n\n${result.icon} Hadiah: *${result.name}*\n│ • 💰 Biaya spin : -${SPIN_COST} Gold\n│ • 👛 Sisa gold : ${rpg.gold} Gold`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'rodafortuna',
  alias: [, 'rod'],
  category: 'rpg',
  description: 'wheel — roda fortuna (100 gold/spin)',
  usage: 'wheel — roda fortuna (100 gold/spin)',
  isOwner: false
}


handler.command = ["rodafortuna", "wheel", "rod"]
handler.help = ['wheel — roda fortuna (100 gold/spin)']
handler.tags = ['rpg']

module.exports = handler