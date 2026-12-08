// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoreport.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoreport.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoreport.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Laporan ke owner & auto-report (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

async function handler(m, { conn, text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'lap': 'laporan', 'trpr': 'autoreport' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  try {
    if (cmd === 'laporan') {
      if (!raw) return m.reply(`Pakai: ${usedPrefix}laporan <isi laporan>\nLaporan diteruskan ke owner.`)
      const ownerNum = ((global.owner || [])[0] || '').toString().replace(/[^0-9]/g, '')
      if (!ownerNum) return m.reply('Nomor owner tidak dikenali di config bot.')
      const sock = conn?.sock || conn
      await sock.sendMessage(ownerNum + '@s.whatsapp.net', { text: `📩 *Laporan dari ${m.sender || 'pengguna'}:*\n\n${raw}` })
      return m.reply('✅ Laporan diteruskan ke owner.')
    }
    const act = (raw.split(/\s+/)[0] || '').toLowerCase()
    if (act === 'on' || act === 'off') {
      setKey('autoreport:enabled', act === 'on')
      return m.reply(`✅ Auto-Report: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: laporan otomatis (error/laporan user) butuh hook dispatcher (belum dihubungkan).' : ''))
    }
    return m.reply(`📩 *Auto-Report*\nStatus: ${getKey('autoreport:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nKirim laporan manual: ${usedPrefix}laporan <teks>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoreport',
  alias: ["ar", "laporan", 'trpr', 'lap'],
  category: 'owner',
  description: 'Laporan ke owner & auto-report (owner only)',
  usage: '.laporan <teks> | .autoreport on/off',
  isOwner: true,
}
handler.command = ["autoreport", "ar", "laporan", "lap", "trpr"]
handler.help = ["laporan <teks>", "autoreport on/off", "autoreport status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler