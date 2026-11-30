// Migrated from plugins-foreign/rara-rewrite/rara-gameB-arenav3.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-arenav3.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-arenav3.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/arenav3.js — Arena vs AI (semua mode melawan AI, seperti referensi), ELO K=32, energi 15, CD 5 menit.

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

const ARENA_ENERGY = 15
const ARENA_CD = 5 * 60 * 1000
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  const mode = text.split(/\s+/)[0] || ''
  try {
    const rpg = getRpg(m)
    if (mode === 'leaderboard' || mode === 'top') {
      const rows = []
      try {
        const users = globalThis.db?.data?.users || {}
        for (const [jid, u] of Object.entries(users)) {
          const pr = u.raraRpgB
          if (pr) rows.push({ jid, name: u.name || pr.name || jid.split('@')[0], rating: pr.pvpRating || 1000, wins: pr.pvpWins || 0, losses: pr.pvpLosses || 0 })
        }
      } catch {}
      for (const [jid, pr] of __mem.entries()) {
        if (!rows.some((r) => r.jid === jid)) rows.push({ jid, name: pr.name || jid.split('@')[0], rating: pr.pvpRating || 1000, wins: pr.pvpWins || 0, losses: pr.pvpLosses || 0 })
      }
      rows.sort((a, b) => b.rating - a.rating)
      const top = rows.slice(0, 10)
      if (!top.length) return m.reply('Belum ada data arena.')
      const msg = top.map((pl, i) => {
        const wr = pl.wins + pl.losses ? Math.round((pl.wins / (pl.wins + pl.losses)) * 100) : 0
        return `${i + 1}. ${pl.name}\n   Rating: *${pl.rating}* | W:${pl.wins} L:${pl.losses} (${wr}%)`
      }).join('\n')
      return m.reply(`🏆 *LEADERBOARD ARENA*\n\n${msg}`)
    }
    if (!mode || !['ranked', 'casual', 'ai', 'bot'].includes(mode)) {
      return m.reply([
        '⚔️ *ARENA v3*',
        '',
        `📊 Rating: *${rpg.pvpRating || 1000}*`,
        `⚡ Cost: *${ARENA_ENERGY} energy*`,
        '',
        '📋 *modes*',
        `🤖 ${p}arenav3 ai — lawan AI (casual, no rating)`,
        `⚔️ ${p}arenav3 ranked — lawan AI (rated, ELO)`,
        `🎮 ${p}arenav3 casual — lawan AI (no stake)`,
        `🏆 ${p}arenav3 leaderboard — peringkat arena`
      ].join('\n'))
    }
    const cd = (rpg.lastArena || 0) + ARENA_CD - Date.now()
    if (cd > 0) return m.reply(`Cooldown arena tersisa *${fmtDur(cd)}*`)
    if ((rpg.energy || 0) < ARENA_ENERGY) return m.reply(`Energi kurang! Butuh *${ARENA_ENERGY}*. Energy: *${rpg.energy}/${rpg.maxEnergy}*`)
    rpg.energy -= ARENA_ENERGY
    rpg.lastArena = Date.now()
    const aiLevel = mode === 'ranked' ? Math.max(1, (rpg.level || 1) + Math.floor(Math.random() * 7) - 3) : (rpg.level || 1)
    const aiAtk = 8 + aiLevel * 2
    const myPower = (rpg.atk || 10) + (rpg.level || 1) * 2 + (rpg.permBonus || 0)
    const aiPower = aiAtk + aiLevel * 2
    const winChance = 1 / (1 + Math.pow(10, (aiPower - myPower) / 20))
    const won = Math.random() < winChance
    let ratingChange = 0
    let goldGain = 20 + Math.floor(Math.random() * 31)
    if (mode === 'ranked') {
      const expected = 1 / (1 + Math.pow(10, ((aiLevel * 30 + 1000) - (rpg.pvpRating || 1000)) / 400))
      ratingChange = won ? Math.max(8, Math.floor((1 - expected) * 32)) : -Math.max(5, Math.floor(expected * 32))
      goldGain += won ? ratingChange * 2 : 0
    }
    if (won) {
      rpg.pvpWins = (rpg.pvpWins || 0) + 1
      if (mode === 'ranked') rpg.pvpRating = (rpg.pvpRating || 1000) + ratingChange
      addGold(rpg, goldGain); addExp(rpg, 50)
      return m.reply(`🏆 *KAMU MENANG!*\n\n│ • ⚔️ Lawan : AI Lv.${aiLevel}\n│ • 📊 Mode : ${mode.toUpperCase()}\n│ • 💰 Gold : +${goldGain} | ✨ EXP : +50${mode === 'ranked' ? `\n│ • 📈 Rating : +${ratingChange} (kini ${rpg.pvpRating})` : ''}`)
    }
    rpg.pvpLosses = (rpg.pvpLosses || 0) + 1
    if (mode === 'ranked') rpg.pvpRating = Math.max(100, (rpg.pvpRating || 1000) + ratingChange)
    return m.reply(`💥 *KAMU KALAH!*\n\n│ • ⚔️ Lawan : AI Lv.${aiLevel}\n│ • 📊 Mode : ${mode.toUpperCase()}${mode === 'ranked' ? `\n│ • 📉 Rating : ${ratingChange} (kini ${rpg.pvpRating})` : ''}\n\nLatih lagi dan coba kembali!`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'arenav3',
  alias: [, 'rnv'],
  category: 'rpg',
  description: 'arenav3 <ai|ranked|casual|leaderboard> — arena PvP vs AI (ELO)',
  usage: 'arenav3 <ai|ranked|casual|leaderboard> — arena PvP vs AI (ELO)',
  isOwner: false
}


handler.command = ["arenav3", "rnv"]
handler.help = ['arenav3 <ai|ranked|casual|leaderboard> — arena PvP vs AI (ELO)']
handler.tags = ['rpg']

module.exports = handler