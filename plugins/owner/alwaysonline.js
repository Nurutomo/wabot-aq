// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-alwaysonline.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-alwaysonline.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-alwaysonline.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Bot tampil online 24 jam (presence keepalive) (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

let timer = null
async function ping(conn) {
  const sock = conn?.sock || conn
  if (typeof sock.sendPresenceUpdate === 'function') await sock.sendPresenceUpdate('available')
}
async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const act = (raw.split(/\s+/)[0] || '').toLowerCase()
  try {
    if (act === 'on') {
      const sock = conn?.sock || conn
      if (typeof sock.sendPresenceUpdate !== 'function') return m.reply('Socket bot tidak mendukung sendPresenceUpdate.')
      await ping(conn)
      if (!timer) timer = setInterval(() => { ping(conn).catch(() => {}) }, 4 * 60000)
      setKey('alwaysonline:enabled', true)
      return m.reply('✅ Always Online: ON — bot mengirim presence "available" tiap 4 menit.')
    }
    if (act === 'off') {
      if (timer) { clearInterval(timer); timer = null }
      setKey('alwaysonline:enabled', false)
      try { const sock = conn?.sock || conn; if (typeof sock.sendPresenceUpdate === 'function') await sock.sendPresenceUpdate('unavailable') } catch {}
      return m.reply('✅ Always Online: OFF.')
    }
    return m.reply(`🟢 *Always Online*\nStatus: ${getKey('alwaysonline:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nNyalakan: ${usedPrefix}alwaysonline on\nMatikan: ${usedPrefix}alwaysonline off`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'alwaysonline',
  alias: ["online24", 'alw', 'onli'],
  category: 'owner',
  description: 'Bot tampil online 24 jam (presence keepalive) (owner only)',
  usage: '.alwaysonline on/off',
  isOwner: true,
}
handler.command = ["alwaysonline", "online24", "alw", "onli"]
handler.help = ["alwaysonline on/off", "alwaysonline status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler