// Migrated from plugins-foreign/rara-rewrite/rara-gameB-rpgcouple.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-rpgcouple.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-rpgcouple.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg-couple/daterpg.js — Jadian via proposal + terima/tolak (trigger-based; referensi memakai jawaban balasan pesan/hook). Min level 5 kedua belah pihak. Nilai ambang dari lib cinta referensi tidak ada di sumber audit, dipakai 5/100/3 (dicatat).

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

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  try {
    const rpg = getRpg(m)
    const sender = m.sender || m.chat
    const me = coupleOf(sender)
    if (text === 'terima' || text === 'tolak') {
      const prop = __propose[sender]
      if (!prop) return m.reply('Tidak ada yang menyatakan cinta padamu saat ini.')
      delete __propose[sender]
      if (text === 'tolak') return m.reply(`💔 Kamu menolak pernyataan cinta @${shortId(prop.from)}.`)
      const c = { spouse: prop.from, spouseName: prop.fromName, affection: 10, since: Date.now(), married: false }
      setCouple(sender, c)
      setCouple(prop.from, { spouse: sender, spouseName: m.pushName || shortId(sender), affection: 10, since: Date.now(), married: false })
      return m.reply(`💕 *CIE CIE, RESMI JADIAN!*\n\n${m.pushName || shortId(sender)} ❤️ ${prop.fromName}\nAffection awal: 10\n\nNaikkan affection dengan kencan: ${p}rpgkencan`)
    }
    if (text === 'status') {
      if (!me) return m.reply('Kamu masih sendiri. Ajak seseorang jadian: ' + p + 'rpgcouple @tag')
      return m.reply(`💕 *STATUS HUBUNGAN*\n\nPasangan: ${me.spouseName}\nAffection: ${me.affection}\nPacaran sejak: ${datingDays(me)} hari lalu\nStatus: ${me.married ? 'Menikah 💍' : 'Pacaran 💕'}`)
    }
    if (me) return m.reply(`Eh udah punya pacar nih! Sama ${me.spouseName}\nAffection: ${me.affection}`)
    if ((rpg.level || 1) < DATING_MIN_LEVEL) return m.reply(`Levelmu belum cukup nih!\nButuh minimal: ${DATING_MIN_LEVEL}\nLevel kamu: ${rpg.level || 1}`)
    const target = m.mentionedJid?.[0] || m.quoted?.sender
    if (!target) return m.reply(`Mau jadian? Tag orangnya atau reply pesannya ya!\nContoh: ${p}rpgcouple @tag`)
    if (target === sender) return m.reply('Tidak bisa jadian dengan diri sendiri.')
    const targetRpg = getRpgBy(target, shortId(target))
    if ((targetRpg.level || 1) < DATING_MIN_LEVEL) return m.reply(`@${shortId(target)} belum cukup level.\nButuh minimal level ${DATING_MIN_LEVEL}`)
    const targetCouple = coupleOf(target)
    if (targetCouple) return m.reply(`@${shortId(target)} sudah punya pasangan!`)
    // Tembakan balasan: target sudah menyatakan ke kita -> langsung jadian
    if (__propose[sender] && __propose[sender].from === target) {
      delete __propose[sender]
      const c = { spouse: target, spouseName: shortId(target), affection: 10, since: Date.now(), married: false }
      setCouple(sender, c)
      setCouple(target, { spouse: sender, spouseName: m.pushName || shortId(sender), affection: 10, since: Date.now(), married: false })
      return m.reply(`💕 *CIE CIE, RESMI JADIAN!*\n\n${m.pushName || shortId(sender)} ❤️ ${shortId(target)}\nKalian saling menyatakan — langsung resmi!`)
    }
    __propose[target] = { from: sender, fromName: m.pushName || shortId(sender), at: Date.now() }
    return m.reply([
      '💘 *PERNYATAAN CINTA!*', '',
      `@${shortId(sender)} menyatakan cinta kepada @${shortId(target)}!`,
      '',
      `│ • Balas dengan: ${p}rpgcouple terima / ${p}rpgcouple tolak`,
      `│ • Atau target ketik: ${p}rpgcouple terima`
    ].join('\n'))
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'jadianmatch',
  alias: ['jdnm', 'rpgc'],
  category: 'rpg',
  description: 'rpgcouple @tag — ajak jadian (min Lv.5)',
  usage: 'rpgcouple @tag — ajak jadian (min Lv.5)',
  isOwner: false
}


handler.command = ["jadianmatch", "rpgcouple", "jdnm", "rpgc"]
handler.help = ['rpgcouple @tag — ajak jadian (min Lv.5)']
handler.tags = ['rpg']

module.exports = handler