// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-setnotfound.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-setnotfound.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-setnotfound.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Atur balasan perintah tidak dikenal (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('notfound:enabled', act === 'on')
      return m.reply(`✅ Not-Found Suggestion: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: saran perintah saat perintah tidak dikenal butuh hook dispatcher (belum dihubungkan); pesan tersimpan di bawah.' : ''))
    }
    if (act === 'pesan') {
      const msg = rest.join(' ').trim()
      if (!msg) return m.reply(`Pakai: ${usedPrefix}setnotfound pesan <teks balasan>\nContoh: ${usedPrefix}setnotfound pesan Maaf, perintah tidak dikenal. Ketik .menu untuk daftar perintah.`)
      setKey('notfound:message', msg)
      return m.reply(`✅ Pesan not-found disimpan:\n"${msg}"`)
    }
    const on = getKey('notfound:enabled', false)
    const msg = getKey('notfound:message', '(belum diatur — default bot)')
    return m.reply(`❓ *Not-Found Config*\nStatus: ${on ? '🟢 ON' : '⚪ OFF'}\nPesan: "${msg}"\n\nUbah: ${usedPrefix}setnotfound pesan <teks>\nNyalakan: ${usedPrefix}setnotfound on`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'setnotfound',
  alias: ["notfoundcfg", "setnf", "stnt", "notf"],
  category: 'owner',
  description: 'Atur balasan perintah tidak dikenal (owner only)',
  usage: '.setnotfound on/off | .setnotfound pesan <teks>',
  isOwner: true,
}
handler.command = ["setnotfound", "notfoundcfg", "setnf", "notf", "stnt"]
handler.help = ["setnotfound on/off", "setnotfound pesan <teks>", "setnotfound status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler