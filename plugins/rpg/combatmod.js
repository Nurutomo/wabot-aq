// Migrated from plugins-foreign/rara-rewrite/rara-gameB-combatmod.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-combatmod.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-combatmod.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/combatmod.js — Buff/debuff/bless/curse/ward/trap dalam satu perintah. DEVIASI: referensi memakai banyak command (buff, debuff, bless...) di satu file; di sini jadi subcommand combatmod agar tidak bentrok dengan buffrpg/debuffrpg/wardrpg. Trap hanya tercatat (tanpa hook).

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

const BUFFS = [
  { name: 'ATK +10', stat: 'atk', value: 10 },
  { name: 'DEF +20', stat: 'def', value: 20 },
  { name: 'SPD +15', stat: 'spd', value: 15 },
  { name: 'HP +100', stat: 'hp', value: 100 },
  { name: 'Crit +10%', stat: 'critRate', value: 10 }
]
const BLESSINGS = ['+10 ATK', '+20 DEF', '+15 HP', '+100 Gold', '+50 EXP']
const DEBUFFS = ['burn', 'slow', 'poison', 'weaken']
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sub = (text.split(/\s+/)[0] || '').toLowerCase()
  try {
    const rpg = getRpg(m)
    if (!sub || sub === 'status') {
      const buffs = (rpg.buffs || []).filter((b) => b.expires > Date.now()).map((b) => b.name).join(', ') || '-'
      const debuffs = (rpg.debuffs || []).filter((b) => b.expires > Date.now()).map((b) => b.name).join(', ') || '-'
      return m.reply([
        '⚔️ *COMBAT MODIFIERS*', '',
        `Buff aktif: ${buffs}`,
        `Debuff aktif: ${debuffs}`,
        '',
        `${p}combatmod buff — buff acak (1 jam)`,
        `${p}combatmod debuff — debuff target (reply, 30 mnt)`,
        `${p}combatmod bless — berkat harian`,
        `${p}combatmod curse — kutuk target (reply)`,
        `${p}combatmod ward — ward 1 jam`,
        `${p}combatmod trap — pasang jebakan di chat`
      ].join('\n'))
    }
    if (sub === 'buff') {
      const buff = pick(BUFFS)
      if (!rpg.buffs) rpg.buffs = []
      rpg.buffs.push({ name: buff.name, stat: buff.stat, value: buff.value, expires: Date.now() + 3600000 })
      rpg[buff.stat] = (rpg[buff.stat] || 0) + buff.value
      return m.reply(`Kamu menerima buff: *${buff.name}*\nBerlangsung: 1 jam`)
    }
    if (sub === 'debuff' || sub === 'curse') {
      const target = m.quoted?.sender || m.mentionedJid?.[0]
      if (!target) return m.reply('Reply target untuk diberi debuff.')
      if (!hasRpg(target)) return m.reply('Target belum terdaftar RPG.')
      const debuff = pick(DEBUFFS)
      const t = getRpgBy(target, shortId(target))
      if (!t.debuffs) t.debuffs = []
      t.debuffs.push({ name: debuff, expires: Date.now() + 1800000 })
      return m.reply(`Musuh terkena efek *${debuff}*!${sub === 'curse' ? ' (kutukan)' : ''}\nBerlangsung: 30 menit`)
    }
    if (sub === 'bless') {
      const lastBless = rpg.lastBless || 0
      if (Date.now() - lastBless < 86400000) {
        const remaining = 86400000 - (Date.now() - lastBless)
        return m.reply(`Berkat harian sudah diambil. Coba lagi ${fmtDur(remaining)} lagi.`)
      }
      rpg.lastBless = Date.now()
      const b = pick(BLESSINGS)
      if (b.includes('ATK')) rpg.atk = (rpg.atk || 10) + 10
      if (b.includes('DEF')) rpg.def = (rpg.def || 5) + 20
      if (b.includes('HP')) rpg.hp = Math.min(rpg.maxHp, (rpg.hp || 0) + 15)
      if (b.includes('Gold')) rpg.gold = (rpg.gold || 0) + 100
      if (b.includes('EXP')) addExp(rpg, 50)
      return m.reply(`✨ Berkat harian: *${b}*`)
    }
    if (sub === 'ward') {
      if ((rpg.mp || 0) < 10) return m.reply('Mana tidak cukup. Butuh 10 mana.')
      rpg.mp -= 10
      rpg.wardUntil = Date.now() + 3600000
      return m.reply('🔆 Ward aktif! Lokasimu aman dari trap & curse selama 1 jam.')
    }
    if (sub === 'trap') {
      if ((rpg.mp || 0) < 10) return m.reply('Mana tidak cukup. Butuh 10 mana.')
      rpg.mp -= 10
      const traps = globalThis.__raraGameBTraps || (globalThis.__raraGameBTraps = {})
      traps[m.chat] = { by: m.sender || m.chat, at: Date.now() }
      return m.reply('🪤 Jebakan dipasang di chat ini! (Jebakan hanya tercatat — tanpa hook, jebakan tidak memicu otomatis.)')
    }
    return m.reply(`Subcommand tidak dikenal: ${sub}\nKetik ${p}combatmod untuk daftar.`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'combatmod',
  alias: [, 'comb'],
  category: 'rpg',
  description: 'combatmod <buff|debuff|bless|curse|ward|trap|status> — pengubah combat',
  usage: 'combatmod <buff|debuff|bless|curse|ward|trap|status> — pengubah combat',
  isOwner: false
}


handler.command = ["combatmod", "comb"]
handler.help = ['combatmod <buff|debuff|bless|curse|ward|trap|status> — pengubah combat']
handler.tags = ['rpg']

module.exports = handler