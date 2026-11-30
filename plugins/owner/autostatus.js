// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autostatus.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autostatus.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autostatus.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Dashboard status semua fitur automasi owner-A (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const FEATURES = [
  ['switch', 'Switch Fitur', 'switch:welcome'],
  ['autojoingc', 'Auto Join Grup', null],
  ['autobc', 'Auto-Broadcast Channel', null],
  ['autoconflict', 'Auto-Conflict Detector', 'autoconflict:enabled'],
  ['autosummary', 'Auto-Summary', 'autosummary:enabled'],
  ['smartwelcome', 'Smart Welcome', 'smartwelcome:enabled'],
  ['autofailover', 'Auto-Failover API', 'failover:enabled'],
  ['autoresource', 'Auto-Resource Optimizer', 'autoresource:settings.enabled'],
  ['autopredict', 'Auto-Predictive Insights', 'autopredict:enabled'],
  ['autosmartmod', 'Auto-Smart Moderation', 'autosmartmod:enabled'],
  ['autoapicheck', 'Auto API Check', 'autoapicheck:enabled'],
  ['autocontent', 'Auto-Content Scheduler', null],
  ['autolang', 'Auto-Translate', 'autolang:enabled'],
  ['autoplugin', 'Plugin Health Monitor', 'autoplugin:enabled'],
  ['rentauto', 'Auto Sewa Reminder', 'rentauto:enabled'],
  ['weeklyreport', 'Weekly Report', 'weeklyreport:enabled'],
  ['autoulah', 'Auto-Birthday', 'autoulah:enabled'],
  ['autochurn', 'Auto-Churn Detection', 'autochurn:enabled'],
  ['swsave', 'Status Save', 'statussave:enabled'],
  ['autoreengage', 'Auto-Reengage', 'autoreengage:enabled'],
  ['autorefill', 'Auto-Refill Limit', 'autorefill:enabled'],
  ['autorenewal', 'Renewal Reminder', 'autorenewal:enabled'],
  ['autohealth', 'Auto Health Check', 'autohealth:enabled'],
  ['autoreport', 'Auto-Report', 'autoreport:enabled'],
  ['audiomenu', 'Audio Menu', 'audiomenu:enabled'],
  ['alwaysonline', 'Always Online', 'alwaysonline:enabled'],
]
function stateOn(key) {
  if (!key) return null
  const s = loadState()
  if (key.includes('.')) {
    const [a, b] = key.split('.')
    return !!(s[a] && s[a][b])
  }
  return !!s[key]
}
async function handler(m, { text, command, usedPrefix }) {
  try {
    const s = loadState()
    const mem = process.memoryUsage()
    const lines = ['🤖 *AutoStatus — Semua Fitur Automasi*', `Uptime: ${Math.floor(process.uptime() / 3600)}j ${Math.floor((process.uptime() % 3600) / 60)}m · RAM: ${(mem.rss / 1048576).toFixed(0)} MB`, '']
    for (const [cmd, label, key] of FEATURES) {
      const v = stateOn(key)
      lines.push(`${v === null ? '⚙️' : v ? '🟢' : '⚪'} ${label} ${v === null ? '(terjadwal/manual)' : v ? 'ON' : 'OFF'}`)
    }
    lines.push('', 'Channel default: ' + (s['channel:default'] || '(belum diset)'))
    lines.push('Menu thumb: V' + (s.menuThumbVariant || 1) + ' · Thumb usage: ' + (s.usageThumbMode || 'auto') + ' · notif: ' + (s.notifThumbMode || 'auto'))
    lines.push('', 'Atur tiap fitur lewat perintahnya masing-masing (lihat .switch list).')
    return m.reply(lines.join('\n'))
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autostatus',
  alias: ["statusauto", "statusautoall", "tstt", "stao", "sll"],
  category: 'owner',
  description: 'Dashboard status semua fitur automasi owner-A (owner only)',
  usage: '.autostatus',
  isOwner: true,
}
handler.command = ["autostatus", "statusauto", "statusautoall", "sll", "stao", "tstt"]
handler.help = ["autostatus"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler