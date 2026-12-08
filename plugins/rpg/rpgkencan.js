// Migrated from plugins-foreign/rara-rewrite/rara-gameB-rpgkencan.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-rpgkencan.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-rpgkencan.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg-couple/kencanmatch.js — 5 aktivitas kencan (biaya/affection/EXP ditulis baru; lib aktivitas referensi tidak ada di sumber audit). Cooldown 1 jam.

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

// State couple disimpan di profil RPG bersama (profile.couple).
// Proposal tertunda disimpan di globalThis agar terbaca semua file couple.
const __propose = globalThis.__raraGameBPropose || (globalThis.__raraGameBPropose = {})
const DATING_MIN_LEVEL = 5
const MARRIAGE_MIN_AFFECTION = 100
const MARRIAGE_MIN_DATING_DAYS = 3
const PUTUS_PENALTY = 200
function coupleOf(jid) { const p = getRpgBy(jid, shortId(jid)); return p.couple || null }
function setCouple(jid, c) { const p = getRpgBy(jid, shortId(jid)); p.couple = c }
function datingDays(c) { return Math.floor((Date.now() - (c.since || Date.now())) / 86400000) }

const KENCAN_ACTIVITIES = [
  { name: 'Jalan sore di taman', cost: 50, energy: 5, affection: 5, exp: 10 },
  { name: 'Makan malam romantis', cost: 150, energy: 10, affection: 12, exp: 25 },
  { name: 'Nonton bareng', cost: 100, energy: 8, affection: 8, exp: 15 },
  { name: 'Piknik di danau', cost: 200, energy: 12, affection: 18, exp: 35 },
  { name: 'Liburan ke pantai', cost: 500, energy: 20, affection: 30, exp: 60 }
]
const KENCAN_CD = 60 * 60 * 1000
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    const rpg = getRpg(m)
    const sender = m.sender || m.chat
    const cinta = coupleOf(sender)
    if (!cinta) return m.reply(`Kamu belum punya pasangan!\nGunakan ${p}jadianmatch @tag dulu`)
    const pickIdx = parseInt(text, 10)
    if (!text || isNaN(pickIdx) || pickIdx < 1 || pickIdx > KENCAN_ACTIVITIES.length) {
      const menu = KENCAN_ACTIVITIES.map((a, i) => `${i + 1}. ${a.name}\n   ${a.cost} gold | ${a.energy} energi | +${a.affection} affection | +${a.exp} exp`).join('\n')
      return m.reply(`💕 *Pilih Aktivitas Kencan*\n\nPasangan: ${cinta.spouseName} · Affection: ${cinta.affection}\nGold: ${rpg.gold || 0}\n\n${menu}\n\nKetik: ${p}rpgkencan <nomor>`)
    }
    const activity = KENCAN_ACTIVITIES[pickIdx - 1]
    const cd = (rpg.lastKencan || 0) + KENCAN_CD - Date.now()
    if (cd > 0) return m.reply(`Kencan cooldown! Tunggu ${fmtDur(cd)} lagi.`)
    if ((rpg.gold || 0) < activity.cost) return m.reply(`Gold tidak cukup! Butuh ${activity.cost} gold.`)
    if ((rpg.energy || 0) < activity.energy) return m.reply(`Energi tidak cukup! Butuh ${activity.energy} energi.`)
    rpg.gold -= activity.cost; rpg.energy -= activity.energy; rpg.lastKencan = Date.now()
    const myCinta = coupleOf(sender)
    myCinta.affection = (myCinta.affection || 0) + activity.affection
    setCouple(sender, myCinta)
    const partner = getRpgBy(myCinta.spouse, myCinta.spouseName)
    const partnerCinta = coupleOf(myCinta.spouse)
    if (partnerCinta) { partnerCinta.affection = (partnerCinta.affection || 0) + activity.affection; setCouple(myCinta.spouse, partnerCinta) }
    addExp(rpg, activity.exp); addExp(partner, activity.exp)
    return m.reply(`💕 *KENCAN BERHASIL — ${activity.name}!*\n\n│ • 💕 Affection : +${activity.affection} (Total: ${myCinta.affection})\n│ • ✨ EXP : +${activity.exp}\n│ • 💰 Gold : -${activity.cost}`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'kencanmatch',
  alias: ['ken', 'rpgk'],
  category: 'rpg',
  description: 'rpgkencan <nomor> — kencan dengan pasangan',
  usage: 'rpgkencan <nomor> — kencan dengan pasangan',
  isOwner: false
}


handler.command = ["kencanmatch", "rpgkencan", "ken", "rpgk"]
handler.help = ['rpgkencan <nomor> — kencan dengan pasangan']
handler.tags = ['rpg']

module.exports = handler