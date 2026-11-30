// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoreengage.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoreengage.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoreengage.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Follow-up manual & template re-engagement user tidak aktif (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const TEMPLATES = [
  'Halo {nama}! Sudah lama tidak terlihat di grup — ada yang bisa kami bantu? 😊',
  'Hai {nama}, kami kangen! Grup lagi rame, mampir yuk 👋',
  'Halo {nama}! Ada fitur baru di bot, coba ketik .menu untuk melihatnya ✨',
]
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
async function handler(m, { conn, text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'fol': 'followup', 'ree': 'reengage', 'trng': 'autoreengage' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  try {
    if (cmd === 'followup') {
      const [numRaw, ...msgParts] = raw.split(/\s+/)
      const num = normNum(numRaw)
      const msg = msgParts.join(' ').trim()
      if (!num || num.length < 10 || !msg) return m.reply(`Pakai: ${usedPrefix}followup <nomor> <pesan>\nContoh: ${usedPrefix}followup 6281234567890 Halo, masih pakai bot?`)
      const sock = conn?.sock || conn
      await sock.sendMessage(num + '@s.whatsapp.net', { text: msg })
      return m.reply(`✅ Follow-up terkirim ke ${num}.`)
    }
    if (cmd === 'reengage' && (raw.split(/\s+/)[0] || '').toLowerCase() === 'template') {
      return m.reply('💬 *Template Re-engage:*\n' + TEMPLATES.map((t, i) => `${i + 1}. ${t}`).join('\n') + `\n\nKirim: ${usedPrefix}followup <nomor> <isi template>`)
    }
    const act = (raw.split(/\s+/)[0] || '').toLowerCase()
    if (act === 'on' || act === 'off') {
      setKey('autoreengage:enabled', act === 'on')
      return m.reply(`✅ Auto-Reengage: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: kirim otomatis ke user tidak aktif butuh data churn + scheduler (belum dihubungkan); pakai .followup untuk kirim manual.' : ''))
    }
    return m.reply(`💬 *Auto-Reengage*\nStatus: ${getKey('autoreengage:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nKirim manual: ${usedPrefix}followup <nomor> <pesan>\nTemplate: ${usedPrefix}reengage template`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoreengage',
  alias: ["followup", "reengage", 'trng', 'fol', 'ree'],
  category: 'owner',
  description: 'Follow-up manual & template re-engagement user tidak aktif (owner only)',
  usage: '.followup <nomor> <pesan> | .reengage template',
  isOwner: true,
}
handler.command = ["autoreengage", "followup", "reengage", "fol", "ree", "trng"]
handler.help = ["followup <nomor> <pesan>", "reengage template", "autoreengage on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler