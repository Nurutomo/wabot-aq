// Migrated from plugins-foreign/rara-rewrite/rara-gameB-huntwild.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-huntwild.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-huntwild.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/huntwildrpg.js — Berburu hewan liar + upgrade anjing pemburu (taring + Rp, bonus EXP 10%/level).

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

// Tool upgrade bersama untuk patrol/huntwild/timetravel: level + material disimpan di profil.
function toolOf(rpg, key) {
  if (!rpg.tools) rpg.tools = {}
  if (!rpg.tools[key]) rpg.tools[key] = { level: 0, count: 0 }
  return rpg.tools[key]
}

const HUNT_COST = 10
const TOOL = {
  fangCost: (lv) => 2 * (lv + 1),
  rpCost: (lv) => 25000 * (lv + 1),
  expBonus: (lv) => 0.1 * lv,
  FANG_CHANCE: 30
}
const ANIMALS = [
  { name: 'kelinci', exp: 20 }, { name: 'rusa', exp: 30 }, { name: 'babi hutan', exp: 35 },
  { name: 'serigala', exp: 40 }, { name: 'beruang', exp: 60 }
]
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  try {
    const rpg = getRpg(m)
    const tool = toolOf(rpg, 'huntwild')
    const lv = tool.level || 0
    if (text === 'status' || text === 'anjing') {
      return m.reply(`🐕 *ANJING PEMBURU KAMU*\n\nLevel : *Lv.${lv}*\n⭐ Bonus EXP : +${10 * lv}%\n🦴 Taring Liar : ${tool.count || 0}x\n💵 Uang : ${rp(rpg.cash)}\n\n💡 Upgrade ke Lv.${lv + 1}: ${TOOL.fangCost(lv)}x Taring + ${rp(TOOL.rpCost(lv))}\nKetik: ${p}huntwild upgrade`)
    }
    if (text === 'upgrade') {
      const needFang = TOOL.fangCost(lv)
      const needRp = TOOL.rpCost(lv)
      if ((tool.count || 0) < needFang) return m.reply(`🦴 Upgrade anjing ke Lv.${lv + 1} butuh ${needFang}x Taring Liar (punya ${tool.count || 0}x) + ${rp(needRp)}.`)
      if ((rpg.cash || 0) < needRp) return m.reply(`💵 Upgrade butuh *${rp(needRp)}*.\nUang kamu: ${rp(rpg.cash)}\n💡 Kerja dulu: ${p}working`)
      tool.count -= needFang; rpg.cash -= needRp; tool.level = lv + 1
      return m.reply(`🐕 *ANJING PEMBURU UPGRADED!*\n\nLevel : Lv.${lv} → Lv.${lv + 1}\n⭐ Bonus EXP : +${10 * (lv + 1)}%\n\n🦴 Material : −${needFang} Taring Liar\n💵 Biaya : ${rp(needRp)}`)
    }
    if ((rpg.energy || 0) < HUNT_COST) return m.reply('Energy tidak cukup.')
    rpg.energy -= HUNT_COST
    const animal = pick(ANIMALS)
    const baseExp = 20
    const expGain = Math.floor(baseExp * (1 + TOOL.expBonus(lv)))
    addExp(rpg, expGain)
    let fangGain = animal.name === 'beruang' ? 2 : 0
    if (fangGain === 0 && Math.random() * 100 < TOOL.FANG_CHANCE) fangGain = 1
    if (fangGain > 0) tool.count = (tool.count || 0) + fangGain
    return m.reply(`🏹 *BERBURU BERHASIL!*\n\nKamu menangkap seekor *${animal.name}*!\n⭐ EXP : +${expGain}\n${fangGain ? `🦴 Taring Liar : +${fangGain}x (total ${tool.count}x)\n` : ''}⚡ Energi : ${rpg.energy}/${rpg.maxEnergy || 100}`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'huntwild',
  alias: [, 'hun', 'hn'],
  category: 'rpg',
  description: 'huntwild — berburu hewan liar (10 energi)',
  usage: 'huntwild — berburu hewan liar (10 energi)',
  isOwner: false
}


handler.command = ["huntwild", "huntwildrpg", "hn", "hun"]
handler.help = ['huntwild — berburu hewan liar (10 energi)']
handler.tags = ['rpg']

module.exports = handler