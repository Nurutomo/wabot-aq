// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-statussave.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-statussave.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-statussave.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Auto-download & teruskan status kontak ke owner (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const act = (raw.split(/\s+/)[0] || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('statussave:enabled', act === 'on')
      return m.reply(`✅ Auto-Download Status: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nStatus kontak akan diteruskan ke DM owner saat diterima.\nCatatan: penerusan butuh hook pesan-status dispatcher (belum dihubungkan); saklar ini tersimpan dan aktif saat hook tersedia.' : ''))
    }
    return m.reply(`📥 *Status Save*\nStatus: ${getKey('statussave:enabled', false) ? '🟢 ON — status kontak diteruskan ke owner' : '⚪ OFF'}\n\nNyalakan: ${usedPrefix}swsave on\nMatikan: ${usedPrefix}swsave off`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'statussave',
  alias: ["autodlstatus", "swsave", "ste", "tdls"],
  category: 'owner',
  description: 'Auto-download & teruskan status kontak ke owner (owner only)',
  usage: '.swsave on/off | .swsave status',
  isOwner: true,
}
handler.command = ["statussave", "autodlstatus", "swsave", "ste", "tdls"]
handler.help = ["swsave on/off", "swsave status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler