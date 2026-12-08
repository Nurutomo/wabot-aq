// Migrated from plugins-foreign/rara-rewrite/rara-gameB-patrol.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-patrol.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-patrol.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/patrol.js — Patroli 6 event acak + upgrade peralatan ranger (lencana + Rp). Alias patrol di-drop (bentrok).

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

const PATROL_COST = 15
const TOOL = {
  badgeCost: (lv) => 2 * (lv + 1),
  rpCost: (lv) => 40000 * (lv + 1),
  rewardBonus: (lv) => 0.1 * lv
}
const EVENTS = [
  { type: 'monster', name: 'Pertempuran Monster', icon: '⚔️', narrative: 'Saat berpatroli di garis depan, seekor Monster Liar muncul dari kegelapan dan menyerangmu!' },
  { type: 'treasure', name: 'Penemuan Harta', icon: '💎', narrative: 'Di sela-sela semak belukar, kamu menemukan peti kayu tua tersembunyi yang berisi gold!' },
  { type: 'nothing', name: 'Patroli Aman', icon: '🛡️', narrative: 'Patroli berlangsung dengan tenang dan tanpa kendala. Seluruh perbatasan terpantau aman.' },
  { type: 'trap', name: 'Jebakan Berbahaya', icon: '⚠️', narrative: 'KREK! Langkahmu memicu jebakan beracun yang dipasang musuh di tanah!' },
  { type: 'merchant', name: 'Pertemuan Pedagang', icon: '🛒', narrative: 'Kamu bertemu dengan Pedagang Keliling misterius yang membagikan barang langka secara gratis!' },
  { type: 'shrine', name: 'Kuil Penyembuhan', icon: '⛩️', narrative: 'Kamu menemukan Kuil Suci Kuno yang mengalirkan aura kehidupan alami.' }
]
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  try {
    const rpg = getRpg(m)
    const tool = toolOf(rpg, 'patrol')
    const lv = tool.level || 0
    if (text === 'status' || text === 'peralatan') {
      return m.reply(`🛡️ PERALATAN RANGER KAMU\n\nLevel : *Lv.${lv}*\n💰 Bonus gold event : +${10 * lv}%\n✨ Bonus EXP event : +${10 * lv}%\n🎖️ Lencana Patroli : ${tool.count || 0}x\n💵 Uang : ${rp(rpg.cash)}\n\n💡 Upgrade ke Lv.${lv + 1}: ${TOOL.badgeCost(lv)}x Lencana + ${rp(TOOL.rpCost(lv))}\nKetik: ${p}patroli upgrade`)
    }
    if (text === 'upgrade') {
      const needBadge = TOOL.badgeCost(lv)
      const needRp = TOOL.rpCost(lv)
      if ((tool.count || 0) < needBadge) return m.reply(`🎖️ Upgrade Peralatan ke Lv.${lv + 1} butuh:\n\n• Lencana Patroli : ${needBadge}x (punya ${tool.count || 0}x)\n• Biaya : ${rp(needRp)}\n\n💡 Lencana didapat dari .patroli sendiri — 25% per patroli, event monster dijamin +1!`)
      if ((rpg.cash || 0) < needRp) return m.reply(`💵 Upgrade butuh *${rp(needRp)}*.\nUang kamu: ${rp(rpg.cash)}\n💡 Kerja dulu: ${p}working`)
      tool.count -= needBadge; rpg.cash -= needRp; tool.level = lv + 1
      return m.reply(`🛡️ PERALATAN UPGRADED!\n\nLevel : Lv.${lv} → Lv.${lv + 1}\n💰 Bonus gold event : +${10 * (lv + 1)}%\n✨ Bonus EXP event : +${10 * (lv + 1)}%\n\n🎖️ Material : −${needBadge} Lencana Patroli\n💵 Biaya : ${rp(needRp)}`)
    }
    if ((rpg.hp || 0) <= 0) return m.reply('HP kamu telah habis! Gunakan item penyembuh atau istirahat terlebih dahulu sebelum berpatroli.')
    if ((rpg.energy || 0) < PATROL_COST) return m.reply(`Energi tidak cukup. Butuh ${PATROL_COST} energi.`)
    rpg.energy -= PATROL_COST
    const event = pick(EVENTS)
    const bonus = TOOL.rewardBonus(lv)
    const lines = [`${event.icon} *${event.name.toUpperCase()}*`, '', event.narrative, '']
    if (event.type === 'monster') {
      const goldGain = Math.floor((Math.floor(Math.random() * 1000) + 500) * (1 + bonus))
      const expGain = Math.floor((Math.floor(Math.random() * 200) + 100) * (1 + bonus))
      addGold(rpg, goldGain); addExp(rpg, expGain)
      tool.count = (tool.count || 0) + 1
      lines.push(`💰 Gold : +${goldGain.toLocaleString('id-ID')}`, `✨ EXP : +${expGain}`, '🎖️ Lencana : +1')
    } else if (event.type === 'treasure') {
      const goldGain = Math.floor((Math.floor(Math.random() * 1200) + 800) * (1 + bonus))
      addGold(rpg, goldGain)
      lines.push(`💰 Harta ditemukan : +${goldGain.toLocaleString('id-ID')} Gold`)
    } else if (event.type === 'nothing') {
      const expGain = Math.floor(50 * (1 + bonus))
      addExp(rpg, expGain)
      lines.push(`✨ EXP : +${expGain} dari pengalaman patroli`)
    } else if (event.type === 'trap') {
      const hpLoss = Math.floor(Math.random() * 16) + 15
      rpg.hp = Math.max(0, (rpg.hp || 100) - hpLoss)
      lines.push(`💔 Kena jebakan : -${hpLoss} HP`)
    } else if (event.type === 'merchant') {
      addItem(rpg, 'hpPotion', 1)
      lines.push('🎁 Pedagang memberimu 1x Ramuan HP gratis!')
    } else if (event.type === 'shrine') {
      rpg.hp = Math.min(rpg.maxHp, (rpg.hp || 100) + 40)
      lines.push('💚 HP : +40')
    }
    if (event.type !== 'monster' && Math.random() * 100 < 25) { tool.count = (tool.count || 0) + 1; lines.push('🎖️ Lencana : +1') }
    lines.push(`⚡ Energi: ${rpg.energy}/${rpg.maxEnergy}`)
    return m.reply(lines.join('\n'))
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'patroli',
  alias: [, 'ptr', 'rngr'],
  category: 'rpg',
  description: 'patroli — patroli perbatasan (15 energi)',
  usage: 'patroli — patroli perbatasan (15 energi)',
  isOwner: false
}


handler.command = ["patroli", "rangerpatrol", "ptr", "rngr"]
handler.help = ['patroli — patroli perbatasan (15 energi)']
handler.tags = ['rpg']

module.exports = handler