// Migrated from plugins-foreign/rara-rewrite/rara-gameB-finaltrial.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-finaltrial.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-finaltrial.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/finaltrialrpg.js — Gate Lv.99 dipertahankan. Referensi hanya menampilkan pesan mulai; rewrite menambahkan simulasi 3 boss + hadiah (deviasi, dicatat).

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

const BOSSES = ['Shadow Knight', 'Inferno Dragon', 'Void Emperor']
async function handler(m, ctx = {}) {
  try {
    const rpg = getRpg(m)
    if ((rpg.level || 1) < 99) return m.reply('🚫 Butuh level 99 untuk ikut ujian akhir.')
    if ((rpg.energy || 0) < 30) return m.reply('Energi tidak cukup. Butuh 30 energi untuk ujian akhir.')
    rpg.energy -= 30
    const power = (rpg.atk || 10) + (rpg.def || 5) + (rpg.level || 99)
    const lines = ['🔥 *UJIAN DIMULAI!*', '', 'Kamu menghadapi 3 boss secara beruntun...']
    let won = true
    for (const b of BOSSES) {
      const roll = Math.random() * 100 + power
      const ok = roll > 95
      lines.push(`${ok ? '✅' : '❌'} ${b}`)
      if (!ok) { won = false; break }
    }
    if (won) {
      addExp(rpg, 1000); addGold(rpg, 500)
      if (!rpg.achievements.includes('Penakluk Ujian Akhir')) rpg.achievements.push('Penakluk Ujian Akhir')
      lines.push('', '🎉 *UJIAN LULUS!* +1000 EXP, +500 gold, medali Penakluk Ujian Akhir.')
    } else {
      rpg.hp = Math.max(1, (rpg.hp || 100) - 20)
      lines.push('', '💀 Kamu gugur di tengah ujian. -20 HP. Latih lagi dan coba kembali!')
    }
    return m.reply(lines.join('\n'))
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'finaltrialrpg',
  alias: [, 'fina'],
  category: 'rpg',
  description: 'finaltrialrpg — ujian akhir 3 boss (min Lv.99)',
  usage: 'finaltrialrpg — ujian akhir 3 boss (min Lv.99)',
  isOwner: false
}


handler.command = ["finaltrialrpg", "ujian", "fina"]
handler.help = ['finaltrialrpg — ujian akhir 3 boss (min Lv.99)']
handler.tags = ['rpg']

module.exports = handler