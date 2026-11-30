// Migrated from plugins-foreign/rara-rewrite/rara-gameB-party.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-party.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-party.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/partyrpg.js — Party maks 5, tambah via reply/tag. Alias tim di-drop (bentrok).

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

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const args = text ? text.split(/\s+/) : []
  const sub = (args[0] || '').toLowerCase()
  try {
    const rpg = getRpg(m)
    if (!rpg.party) rpg.party = []
    const target = m.mentionedJid?.[0] || m.quoted?.sender
    if (sub === 'tambah' || m.quoted || target) {
      if (!target) return m.reply(`Reply seseorang atau tag untuk mengajak bergabung.\nContoh: ${p}party tambah @user`)
      if (rpg.party.includes(target)) return m.reply('Sudah ada di party.')
      if (rpg.party.length >= 5) return m.reply('Party sudah penuh (max 5).')
      rpg.party.push(target)
      return m.reply(`✅ ${shortId(target)} ditambahkan ke party-mu.`)
    }
    if (sub === 'keluar' || sub === 'hapus') {
      const who = target || (m.sender || m.chat)
      const idx = rpg.party.indexOf(who)
      if (idx < 0) return m.reply('Orang itu tidak ada di party-mu.')
      rpg.party.splice(idx, 1)
      return m.reply(`👋 ${shortId(who)} keluar dari party.`)
    }
    if (!rpg.party.length) return m.reply('👥 Party-mu kosong. Reply seseorang untuk mengajak bergabung.')
    return m.reply(`👥 *PARTY-MU:*\n${rpg.party.map((id, i) => `${i + 1}. ${shortId(id)}`).join('\n')}\n\nTambah: reply pesan + ${p}party · Hapus: ${p}party hapus @user`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'party',
  alias: [, 'part'],
  category: 'rpg',
  description: 'party — kelola party (maks 5)',
  usage: 'party — kelola party (maks 5)',
  isOwner: false
}


handler.command = ["party", "partyrpg", "part"]
handler.help = ['party — kelola party (maks 5)']
handler.tags = ['rpg']

module.exports = handler