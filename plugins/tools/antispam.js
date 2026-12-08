// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-antispam.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-antispam.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-antispam.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/antispammenu.js): menu anti-spam untuk
// .menu/.allmenu + command fitur — batas panggilan per pengguna dalam jendela
// waktu + cooldown, pengaturan terpisah grup/DM, owner bisa atur on/off/limit.
// Implementasi ini ditulis dari nol: pengaturan disimpan di file tmp (JSON),
// tracker panggilan in-memory. CATATAN: penegakan (blokir otomatis) butuh hook
// dispatcher bot yang tidak tersedia untuk plugin asing — file ini menyediakan
// pengaturan + fungsi cek yang bisa dipakai dispatcher bila dihubungkan.
// Perintah di sini: lihat/atur status saja (owner only).
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STATE = path.join(os.tmpdir(), 'rara-toolsA-antispam.json')
const trackers = new Map()
const config = {
  name: 'antispammenu',
  alias: ['antispammenuv2', 'aspmenu', 'aspmenuv2', 'anu', 'an2', 'asp', 'aspm'],
  category: 'tools',
  description: 'Menu anti-spam (.menu/.allmenu + fitur) — atur limit & cooldown (owner)',
  usage: '.antispammenu | .antispammenu on|off | .antispammenu limit <menu|fitur> <angka> | .antispammenu status'
}

function defaults() {
  return {
    group: { menu: { enabled: false, limit: 3, windowMs: 30000, cooldownMs: 60000 }, fitur: { enabled: false, limit: 5, windowMs: 30000, cooldownMs: 60000 } },
    dm: { menu: { enabled: true, limit: 1, windowMs: 20000, cooldownMs: 20000 }, fitur: { enabled: false, limit: 5, windowMs: 30000, cooldownMs: 60000 } }
  }
}
function load() {
  try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return defaults() }
}
function save(s) { fs.writeFileSync(STATE, JSON.stringify(s, null, 2), { mode: 0o600 }) }
function checkMenuSpam(m) {
  const s = load()
  const scope = (m.isGroup ? s.group : s.dm)
  const cmd = String(m.command || '').toLowerCase()
  const menuCmds = ['menu', 'help', 'bantuan', 'commands', 'm', 'allmenu', 'fullmenu', 'am', 'allcommand', 'semua']
  const kind = menuCmds.includes(cmd) ? 'menu' : 'fitur'
  const rule = scope[kind]
  if (!rule?.enabled || m.isOwner || m.fromMe) return { blocked: false }
  const now = Date.now()
  const key = `${m.isGroup ? 'gc' : 'dm'}_${kind}_${m.sender}`
  let t = trackers.get(key)
  if (!t) { t = { calls: [], cooldownUntil: 0 }; trackers.set(key, t) }
  if (now < t.cooldownUntil) return { blocked: true, remainingMs: t.cooldownUntil - now, kind }
  t.calls = t.calls.filter((c) => now - c < rule.windowMs)
  t.calls.push(now)
  if (t.calls.length > rule.limit) {
    t.cooldownUntil = now + rule.cooldownMs
    t.calls = []
    return { blocked: true, remainingMs: rule.cooldownMs, kind }
  }
  return { blocked: false }
}
function fmt(s) {
  const row = (label, r) => `${label}: ${r.enabled ? 'ON' : 'OFF'} (limit ${r.limit}/${r.windowMs / 1000} dtk, cooldown ${r.cooldownMs / 1000} dtk)`
  return ['Status anti-spam menu:', 'Grup — ' + row('menu', s.group.menu), 'Grup — ' + row('fitur', s.group.fitur), 'DM — ' + row('menu', s.dm.menu), 'DM — ' + row('fitur', s.dm.fitur)].join('\n')
}
const MENU = 'ANTI-SPAM MENU\n\n'
  + 'Membatasi berapa kali seseorang boleh memanggil .menu dan command fitur dalam jendela waktu.\n\n'
  + '.antispammenu status — lihat pengaturan\n'
  + '.antispammenu on — aktifkan semua (grup+DM)\n'
  + '.antispammenu off — matikan semua\n'
  + '.antispammenu limit <menu|fitur> <angka> — ubah limit\n'
  + '\nCatatan: penegakan otomatis butuh hook dispatcher; pengaturan di sini tersimpan dan siap dipakai dispatcher bila dihubungkan.'

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'an2': 'antispammenuv2', 'anu': 'antispammenu', 'asp': 'aspmenu', 'aspm': 'aspmenuv2' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const parts = arg.split(/\s+/)
  try {
    if (m.isOwner === false) { await m.reply('Perintah ini khusus owner.'); return }
    const s = load()
    const sub = (parts[0] || '').toLowerCase()
    if (!sub || sub === 'status') { await m.reply(sub === 'status' ? fmt(s) : MENU + '\n\n' + fmt(s)); return }
    if (sub === 'on' || sub === 'off') {
      const on = sub === 'on'
      for (const scope of [s.group, s.dm]) for (const k of ['menu', 'fitur']) scope[k].enabled = on
      save(s)
      await m.reply(`Anti-spam menu ${on ? 'DIAKTIFKAN' : 'DIMATIKAN'} (grup + DM).\n\n${fmt(s)}`)
      return
    }
    if (sub === 'limit') {
      const kind = (parts[1] || '').toLowerCase()
      const n = parseInt(parts[2], 10)
      if (!['menu', 'fitur'].includes(kind) || !n || n < 1 || n > 50) {
        await m.reply('Contoh: .antispammenu limit <menu|fitur> <angka 1-50>')
        return
      }
      for (const scope of [s.group, s.dm]) scope[kind].limit = n
      save(s)
      await m.reply(`Limit ${kind} diubah jadi ${n}.\n\n${fmt(s)}`)
      return
    }
    await m.reply(MENU)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['antispammenu', 'antispammenu status', 'antispammenu on|off']
handler.tags = ['tools']

module.exports = handler
module.exports.checkMenuSpam = checkMenuSpam
