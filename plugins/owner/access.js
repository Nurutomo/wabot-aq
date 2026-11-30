// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-access.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-access.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-access.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Kelola akses bot berdurasi (owner only)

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
function grants() { return getKey('access:list', []) }
function saveGrants(l) { setKey('access:list', l) }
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
      const dur = parseDur(b)
      if (!num || num.length < 10 || !dur) return m.reply(`Pakai: ${usedPrefix}akses tambah <nomor> <durasi>\nContoh: ${usedPrefix}akses tambah 6281234567890 7d\nDurasi: 30m / 2j / 7d / 30d`)
      const list = grants().filter((g) => g.num !== num)
      list.push({ num, until: Date.now() + dur })
      saveGrants(list)
      return m.reply(`✅ Akses diberikan ke ${num} selama ${Math.round(dur / 86400000 * 10) / 10} hari (sampai ${new Date(Date.now() + dur).toLocaleDateString('id-ID')}).\nCatatan: penegakan akses di pesan masuk butuh hook dispatcher (belum dihubungkan).`)
    }
    if (act === 'hapus' && a) {
      const num = normNum(a)
      saveGrants(grants().filter((g) => g.num !== num))
      return m.reply(`✅ Akses ${num} dicabut.`)
    }
    if (act === 'list' || !act) {
      const list = grants()
      if (!list.length) return m.reply('📋 Belum ada akses berdurasi.\nPakai: ' + usedPrefix + 'akses tambah <nomor> <durasi>')
      const now = Date.now()
      return m.reply('📋 *Akses Bot:*\n' + list.map((g) => {
        const d = Math.ceil((g.until - now) / 86400000)
        return `${d < 0 ? '🔴' : '🟢'} ${g.num} — ${d < 0 ? 'kadaluarsa ' + Math.abs(d) + ' hari lalu' : 'sisa ' + d + ' hari'}`
      }).join('\n'))
    }
    return m.reply(`Pakai: ${usedPrefix}akses tambah <nomor> <durasi> | ${usedPrefix}akses list | ${usedPrefix}akses hapus <nomor>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'akses',
  alias: ["addakses", 'ddks'],
  category: 'owner',
  description: 'Kelola akses bot berdurasi (owner only)',
  usage: '.akses tambah <nomor> <7d> | .akses list',
  isOwner: true,
}
handler.command = ["akses", "addakses", "ddks"]
handler.help = ["akses tambah <nomor> <durasi>", "akses list", "akses hapus <nomor>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler