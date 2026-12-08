// Migrated from plugins-foreign/rara-rewrite/rara-gameB-gbank.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-gbank.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-gbank.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/gbankrpg.js — Bank guild saldo/setor/tarik. DEVIASI: tambah subcommand buat (referensi mengasumsikan guild sudah ada dari perintah lain yang tidak ada di batch ini).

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

const __guilds = globalThis.__raraGameBGuilds || (globalThis.__raraGameBGuilds = {})
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const args = text ? text.split(/\s+/) : []
  const aksi = (args[0] || '').toLowerCase()
  const jumlah = parseInt(args[1] || '0', 10)
  try {
    const rpg = getRpg(m)
    if (aksi === 'buat') {
      const name = args.slice(1).join(' ').trim()
      if (!name) return m.reply(`Format: ${p}gbankrpg buat <nama guild>`)
      if (rpg.guild) return m.reply(`Kamu sudah tergabung guild *${rpg.guild}*.`)
      if (__guilds[name]) return m.reply(`Guild *${name}* sudah ada.`)
      __guilds[name] = { balance: 0, members: [m.sender || m.chat] }
      rpg.guild = name
      return m.reply(`🏰 Guild *${name}* dibuat! Kamu menjadi anggota pertama.\n\nCek saldo: ${p}gbankrpg saldo`)
    }
    if (!rpg.guild) return m.reply(`⚠️ Kamu belum tergabung guild.\n\nBuat guild baru: ${p}gbankrpg buat <nama>`)
    if (!__guilds[rpg.guild]) __guilds[rpg.guild] = { balance: 0, members: [] }
    const gb = __guilds[rpg.guild]
    if (!aksi) return m.reply(`🏰 *GUILD BANK — ${rpg.guild}*\n\ngbankrpg saldo → cek saldo guild\ngbankrpg setor <jumlah> → setor gold\ngbankrpg tarik <jumlah> → tarik gold`)
    if (aksi === 'saldo') return m.reply(`🏰 Saldo Guild: *${gb.balance} gold*`)
    if (aksi === 'setor') {
      if (!jumlah || jumlah <= 0) return m.reply('Jumlah tidak valid.')
      if ((rpg.gold || 0) < jumlah) return m.reply(`💰 Tidak cukup. Kamu punya ${rpg.gold}.`)
      rpg.gold -= jumlah; gb.balance += jumlah
      return m.reply(`✅ Kamu menyetor ${jumlah} gold ke bank guild.\nSaldo guild: ${gb.balance} gold`)
    }
    if (aksi === 'tarik') {
      if (!jumlah || jumlah <= 0) return m.reply('Jumlah tidak valid.')
      if (gb.balance < jumlah) return m.reply(`Saldo guild tidak cukup. Saldo: ${gb.balance} gold.`)
      gb.balance -= jumlah; rpg.gold = (rpg.gold || 0) + jumlah
      return m.reply(`✅ Kamu menarik ${jumlah} gold dari bank guild.\nSaldo guild: ${gb.balance} gold`)
    }
    return m.reply(`Perintah tidak dikenal: ${aksi}\nKetik ${p}gbankrpg untuk panduan.`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'gbank',
  alias: [, 'gb'],
  category: 'rpg',
  description: 'gbankrpg — bank guild (saldo/setor/tarik)',
  usage: 'gbankrpg — bank guild (saldo/setor/tarik)',
  isOwner: false
}


handler.command = ["gbank", "gbankrpg", "gb"]
handler.help = ['gbankrpg — bank guild (saldo/setor/tarik)']
handler.tags = ['rpg']

module.exports = handler