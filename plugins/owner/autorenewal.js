// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autorenewal.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autorenewal.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autorenewal.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Pengingat perpanjangan premium (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function renewals() { return getKey('autorenewal:list', []) }
function saveRenewals(l) { setKey('autorenewal:list', l) }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, b] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'tambah') {
      const num = normNum(a)
      if (!num || num.length < 10 || !/^\d{4}-\d{2}-\d{2}$/.test(b || '')) return m.reply(`Pakai: ${usedPrefix}renewal tambah <nomor> <YYYY-MM-DD>\nContoh: ${usedPrefix}renewal tambah 6281234567890 2026-12-28`)
      const end = new Date(b + 'T00:00:00')
      if (isNaN(end)) return m.reply('Tanggal tidak valid.')
      const list = renewals().filter((r) => r.num !== num)
      list.push({ num, end: b })
      saveRenewals(list)
      return m.reply(`✅ Premium ${num} dicatat berakhir ${b}.`)
    }
    if (act === 'hapus' && a) {
      const num = normNum(a)
      saveRenewals(renewals().filter((r) => r.num !== num))
      return m.reply(`✅ Catatan renewal ${num} dihapus.`)
    }
    if (act === 'cek' || act === 'list' || !act) {
      const list = renewals()
      if (!list.length) return m.reply('📋 Belum ada catatan renewal premium.\nPakai: ' + usedPrefix + 'renewal tambah <nomor> <YYYY-MM-DD>')
      const now = new Date(); now.setHours(0, 0, 0, 0)
      const rows = list.map((r) => ({ ...r, d: Math.round((new Date(r.end + 'T00:00:00') - now) / 86400000) })).sort((p, q) => p.d - q.d)
      return m.reply('🔔 *Renewal Premium:*\n' + rows.map((r) => `${r.d < 0 ? '🔴 KADALUARSA ' + Math.abs(r.d) + ' hari lalu' : r.d === 0 ? '🟠 HARI INI' : r.d <= 7 ? '🟡 ' + r.d + ' hari lagi' : '🟢 ' + r.d + ' hari lagi'} — ${r.num} · sampai ${r.end}`).join('\n'))
    }
    if (act === 'on' || act === 'off') {
      setKey('autorenewal:enabled', act === 'on')
      return m.reply(`✅ Premium Renewal Reminder: *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    return m.reply(`Pakai: ${usedPrefix}renewal tambah <nomor> <YYYY-MM-DD> | ${usedPrefix}renewal cek | ${usedPrefix}renewal hapus <nomor>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autorenewal',
  alias: ["premiumreminder", "renewal", 'trnw', 'prer', 'rnw'],
  category: 'owner',
  description: 'Pengingat perpanjangan premium (owner only)',
  usage: '.renewal tambah <nomor> <YYYY-MM-DD> | .renewal cek',
  isOwner: true,
}
handler.command = ["autorenewal", "premiumreminder", "renewal", "prer", "rnw", "trnw"]
handler.help = ["renewal tambah <nomor> <YYYY-MM-DD>", "renewal cek", "renewal hapus <nomor>", "autorenewal on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler