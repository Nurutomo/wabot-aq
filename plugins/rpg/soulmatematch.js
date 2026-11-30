// Migrated from plugins-foreign/rara-rewrite/rara-gameB-soulmatematch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-soulmatematch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-soulmatematch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg-couple/soulmatematch.js — Skor kecocokan deterministik dari hash pasangan + selisih level + bonus 15 bila sudah pacaran (tier sama dengan referensi).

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

const TIERS = [
  { min: 90, emoji: '👑', label: 'Soulmate', note: 'Kalo ini bukan jodoh, apalagi yang lain' },
  { min: 75, emoji: '💘', label: 'High Match', note: 'Beda tapi saling melengkapi' },
  { min: 60, emoji: '❤️', label: 'Cocok', note: 'Ada chemistry, cuma butuh usaha' },
  { min: 45, emoji: '🫠', label: 'Biasa', note: 'Bisa, tapi agak nggak nyambung' },
  { min: 0, emoji: '💔', label: 'Friendzone', note: 'Mending jadian temen dulu' }
]
function hashScore(a, b) {
  const s = String(a) + '|' + String(b)
  let h = 0
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return 30 + (h % 60)
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  try {
    const rpg = getRpg(m)
    const sender = m.sender || m.chat
    const target = m.mentionedJid?.[0] || m.quoted?.sender
    if (!target) return m.reply(`Cek compatibility kamu sama seseorang berdasarkan RPG stats!\nContoh: ${p}soulmatematch @tag`)
    const targetRpg = getRpgBy(target, shortId(target))
    let score = hashScore(sender, target)
    const levelDiff = Math.abs((rpg.level || 1) - (targetRpg.level || 1))
    if (levelDiff <= 3) score += 5
    else if (levelDiff > 15) score -= 5
    const myCinta = coupleOf(sender)
    if (myCinta && myCinta.spouse === target) score = Math.min(100, score + 15)
    score = Math.max(0, Math.min(100, score))
    const tier = TIERS.find((t) => score >= t.min)
    return m.reply([
      '💘 *SOULMATE MATCH*', '',
      `│ • Level : ${rpg.level || 1} vs ${targetRpg.level || 1}`,
      `│ • Job : ${rpg.job} vs ${targetRpg.job}`,
      '',
      `${tier.emoji} *KECOCOKAN ${score}%!*`,
      `*${tier.label}* — ${tier.note}`
    ].join('\n'))
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'soulmatematch',
  alias: ['soul'],
  category: 'rpg',
  description: 'soulmatematch @tag — cek kecocokan soulmate',
  usage: 'soulmatematch @tag — cek kecocokan soulmate',
  isOwner: false
}


handler.command = ["soulmatematch", "soul"]
handler.help = ['soulmatematch @tag — cek kecocokan soulmate']
handler.tags = ['rpg']

module.exports = handler