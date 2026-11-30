// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-audiomenu.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-audiomenu.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-audiomenu.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Menu dengan musik latar (owner only)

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
      setKey('audiomenu:enabled', act === 'on')
      return m.reply(`✅ Menu dengan Musik: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: musik latar menu butuh hook pengirim menu dispatcher (belum dihubungkan); saklar tersimpan.' : ''))
    }
    return m.reply(`🎵 *Menu with Music*\nStatus: ${getKey('audiomenu:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nNyalakan: ${usedPrefix}menuwithmusic on\nMatikan: ${usedPrefix}menuwithmusic off`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'menuwithmusic',
  alias: ["aktifaudiomenu", 'mnw', 'akt'],
  category: 'owner',
  description: 'Menu dengan musik latar (owner only)',
  usage: '.menuwithmusic on/off',
  isOwner: true,
}
handler.command = ["menuwithmusic", "aktifaudiomenu", "akt", "mnw"]
handler.help = ["menuwithmusic on/off", "menuwithmusic status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler