// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-rentauto.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-rentauto.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-rentauto.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Manajer sewa & premium otomatis: pengingat kadaluarsa (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function parseDur(s) {
  const m = /^(\d+)(d|j|m)$/i.exec(String(s || '').trim())
  if (!m) return 0
  const n = parseInt(m[1], 10)
  return m[2].toLowerCase() === 'd' ? n * 86400000 : m[2].toLowerCase() === 'j' ? n * 3600000 : n * 60000
}
function rentals() { return getKey('rentauto:list', []) }
function saveRentals(l) { setKey('rentauto:list', l) }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
function daysLeft(end) { return Math.ceil((end - Date.now()) / 86400000) }
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, b, c] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'tambah') {
      const num = normNum(a)
      const dur = parseDur(b)
      const jenis = (c || 'sewa').toLowerCase() === 'premium' ? 'premium' : 'sewa'
      if (!num || num.length < 10 || !dur) return m.reply(`Pakai: ${usedPrefix}rentauto tambah <nomor> <durasi> [sewa/premium]\nContoh: ${usedPrefix}rentauto tambah 6281234567890 30d premium\nDurasi: 7d / 30d / 2j / 30m`)
      const list = rentals().filter((r) => r.num !== num)
      list.push({ num, jenis, start: Date.now(), end: Date.now() + dur })
      saveRentals(list)
      return m.reply(`✅ ${jenis} dicatat untuk ${num} — berakhir ${new Date(Date.now() + dur).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} (${Math.round(dur / 86400000)} hari).\nCatatan: ini pencatatan & pengingat saja; pemberian status premium dilakukan lewat .approveprem (owner).`)
    }
    if (act === 'hapus' && a) {
      const num = normNum(a)
      saveRentals(rentals().filter((r) => r.num !== num))
      return m.reply(`✅ Catatan sewa/premium ${num} dihapus.`)
    }
    if (act === 'cek' || act === 'list' || !act) {
      const list = rentals()
      if (!list.length) return m.reply('📋 Belum ada catatan sewa/premium.\nPakai: ' + usedPrefix + 'rentauto tambah <nomor> <durasi>')
      const lines = ['📋 *Sewa & Premium:*']
      for (const r of list) {
        const d = daysLeft(r.end)
        const flag = d < 0 ? '🔴 KADALUARSA' : d <= 1 ? '🟠 H-1' : d <= 3 ? '🟡 H-3' : '🟢'
        lines.push(`${flag} ${r.num} (${r.jenis}) — ${d < 0 ? 'berakhir ' + Math.abs(d) + ' hari lalu' : 'sisa ' + d + ' hari'} · sampai ${new Date(r.end).toLocaleDateString('id-ID')}`)
      }
      return m.reply(lines.join('\n'))
    }
    if (act === 'on' || act === 'off') {
      setKey('rentauto:enabled', act === 'on')
      return m.reply(`✅ Auto Sewa Reminder: *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    return m.reply(`Pakai: ${usedPrefix}rentauto tambah <nomor> <durasi> | ${usedPrefix}rentauto cek | ${usedPrefix}rentauto hapus <nomor>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rentauto',
  alias: ["autopremium", "autosewa", "sewaauto", "rnt", "tprm", "tsw", "swt"],
  category: 'owner',
  description: 'Manajer sewa & premium otomatis: pengingat kadaluarsa (owner only)',
  usage: '.rentauto tambah <nomor> <30d> | .rentauto cek',
  isOwner: true,
}
handler.command = ["rentauto", "autopremium", "autosewa", "sewaauto", "rnt", "swt", "tprm", "tsw"]
handler.help = ["rentauto tambah <nomor> <durasi> [sewa/premium]", "rentauto cek", "rentauto hapus <nomor>", "rentauto on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler