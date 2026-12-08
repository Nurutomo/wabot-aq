// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autorefill.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autorefill.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autorefill.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Isi ulang limit user otomatis/manual (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function digitsOf(jid) { return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
function findUserKey(num) {
  const users = global.db?.data?.users || {}
  for (const key of Object.keys(users)) { if (digitsOf(key) === num) return key }
  return null
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, b] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'set') {
      const n = parseInt(a, 10)
      if (!n || n < 1 || n > 100) return m.reply('Jumlah isi ulang 1-100.\nPakai: ' + usedPrefix + 'refill set <jumlah>')
      setKey('autorefill:amount', n)
      return m.reply(`✅ Jumlah isi ulang default: ${n} limit.`)
    }
    if (act === 'cek' && a) {
      const num = normNum(a)
      const key = findUserKey(num)
      if (!key) return m.reply('User ' + num + ' tidak ditemukan di database bot.')
      const u = global.db.data.users[key]
      return m.reply(`💳 *Limit ${num}*\nLimit saat ini: ${u.limit ?? '-'}\nEXP: ${u.exp ?? '-'} · Level: ${u.level ?? '-'}`)
    }
    if (act === 'now' && a) {
      if (!global.db?.data?.users) return m.reply('Database bot tidak tersedia.')
      const num = normNum(a)
      const amount = Math.min(parseInt(b, 10) || getKey('autorefill:amount', 10), 100)
      let key = findUserKey(num)
      if (!key) { key = num + '@s.whatsapp.net'; global.db.data.users[key] = { exp: 0, limit: 0, level: 1 } }
      const u = global.db.data.users[key]
      u.limit = (u.limit || 0) + amount
      if (typeof global.db.write === 'function') { try { await global.db.write() } catch {} }
      return m.reply(`✅ Limit ${num} ditambah ${amount} → sekarang ${u.limit}.`)
    }
    if (act === 'on' || act === 'off') {
      setKey('autorefill:enabled', act === 'on')
      return m.reply(`✅ Auto-Refill: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: isi ulang berkala butuh scheduler dispatcher (belum dihubungkan); pakai .refill now untuk isi manual.' : ''))
    }
    if (!act) {
      return m.reply(`💳 *Auto-Refill Limit*\nStatus: ${getKey('autorefill:enabled', false) ? '🟢 ON' : '⚪ OFF'} · Jumlah default: ${getKey('autorefill:amount', 10)}\n\nIsi manual: ${usedPrefix}refill now <nomor> [jumlah]\nCek: ${usedPrefix}refill cek <nomor>\nAtur jumlah: ${usedPrefix}refill set <jumlah>`)
    }
    return m.reply(`Pakai: ${usedPrefix}refill now <nomor> [jumlah] | ${usedPrefix}refill cek <nomor> | ${usedPrefix}refill set <jumlah>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autorefill',
  alias: ["refill", "restock", 'trf', 'rek'],
  category: 'owner',
  description: 'Isi ulang limit user otomatis/manual (owner only)',
  usage: '.refill now <nomor> | .refill cek <nomor>',
  isOwner: true,
}
handler.command = ["autorefill", "refill", "restock", "rek", "trf"]
handler.help = ["refill now <nomor> [jumlah]", "refill cek <nomor>", "refill set <jumlah>", "autorefill on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler