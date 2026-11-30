// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-blacklist.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-blacklist.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-blacklist.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Daftar blokir nomor (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function list() { return getKey('blacklist:list', []) }
function saveList(l) { setKey('blacklist:list', l) }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'tambah') {
      const num = normNum(a)
      if (!num || num.length < 10) return m.reply(`Pakai: ${usedPrefix}blacklist tambah <nomor> [alasan]\nContoh: ${usedPrefix}blacklist tambah 6281234567890 spam`)
      const l = list().filter((x) => x.num !== num)
      l.push({ num, reason: rest.join(' ') || '', at: new Date().toISOString() })
      saveList(l)
      return m.reply(`✅ ${num} masuk blacklist${rest.length ? ' (' + rest.join(' ') + ')' : ''}.\nCatatan: pemblokiran pesan masuk butuh hook dispatcher (belum dihubungkan).`)
    }
    if (act === 'hapus' && a) {
      const num = normNum(a)
      saveList(list().filter((x) => x.num !== num))
      return m.reply(`✅ ${num} dihapus dari blacklist.`)
    }
    const l = list()
    if (!l.length) return m.reply('📋 Blacklist kosong.\nPakai: ' + usedPrefix + 'blacklist tambah <nomor> [alasan]')
    return m.reply('🚫 *Blacklist (' + l.length + '):*\n' + l.map((x) => `• ${x.num}${x.reason ? ' — ' + x.reason : ''}`).join('\n'))
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'blacklist',
  alias: ["bl", "bst"],
  category: 'owner',
  description: 'Daftar blokir nomor (owner only)',
  usage: '.blacklist tambah <nomor> | .blacklist list',
  isOwner: true,
}
handler.command = ["blacklist", "bl", "bst"]
handler.help = ["blacklist tambah <nomor> [alasan]", "blacklist hapus <nomor>", "blacklist list"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler