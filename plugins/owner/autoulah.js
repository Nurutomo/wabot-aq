// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoulah.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoulah.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoulah.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Pengingat ulang tahun otomatis (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function bdays() { return getKey('autoulah:list', []) }
function saveBdays(l) { setKey('autoulah:list', l) }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
function daysUntil(ddmm) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(ddmm)
  if (!m) return -1
  const now = new Date()
  const at = new Date(now.getFullYear(), parseInt(m[2], 10) - 1, parseInt(m[1], 10))
  if (at < new Date(now.getFullYear(), now.getMonth(), now.getDate())) at.setFullYear(at.getFullYear() + 1)
  return Math.round((at - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000)
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, b, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'tambah') {
      const num = normNum(a)
      if (!num || num.length < 10 || !/^\d{1,2}-\d{1,2}$/.test(b || '')) return m.reply(`Pakai: ${usedPrefix}autoulah tambah <nomor> <DD-MM> [nama]\nContoh: ${usedPrefix}autoulah tambah 6281234567890 25-12 Budi`)
      const list = bdays().filter((x) => x.num !== num)
      list.push({ num, date: b, name: rest.join(' ') || '' })
      saveBdays(list)
      return m.reply(`✅ Ulang tahun dicatat: ${num}${rest.length ? ' (' + rest.join(' ') + ')' : ''} — ${b}.`)
    }
    if (act === 'hapus' && a) {
      const num = normNum(a)
      saveBdays(bdays().filter((x) => x.num !== num))
      return m.reply(`✅ Catatan ulang tahun ${num} dihapus.`)
    }
    if (act === 'cek' || act === 'list' || !act) {
      const list = bdays()
      if (!list.length) return m.reply('🎂 Belum ada catatan ulang tahun.\nPakai: ' + usedPrefix + 'autoulah tambah <nomor> <DD-MM> [nama]')
      const rows = list.map((x) => ({ ...x, d: daysUntil(x.date) })).sort((p, q) => p.d - q.d)
      return m.reply('🎂 *Ulang Tahun:*\n' + rows.map((x) => `${x.d === 0 ? '🎉 HARI INI!' : x.d === 1 ? '⏰ Besok' : '• ' + x.d + ' hari lagi'} — ${x.num}${x.name ? ' (' + x.name + ')' : ''} · ${x.date}`).join('\n'))
    }
    if (act === 'on' || act === 'off') {
      setKey('autoulah:enabled', act === 'on')
      return m.reply(`✅ Auto-Birthday: *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    return m.reply(`Pakai: ${usedPrefix}autoulah tambah <nomor> <DD-MM> | ${usedPrefix}autoulah cek | ${usedPrefix}autoulah hapus <nomor>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoulah',
  alias: ["autobday", "tlh", "tbd"],
  category: 'owner',
  description: 'Pengingat ulang tahun otomatis (owner only)',
  usage: '.autoulah tambah <nomor> <DD-MM> | .autoulah cek',
  isOwner: true,
}
handler.command = ["autoulah", "autobday", "tbd", "tlh"]
handler.help = ["autoulah tambah <nomor> <DD-MM> [nama]", "autoulah cek", "autoulah hapus <nomor>", "autoulah on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler