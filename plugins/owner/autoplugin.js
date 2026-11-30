// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoplugin.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoplugin.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoplugin.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Monitor kesehatan plugin bot (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function countJs(dir) {
  let n = 0
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) n += countJs(dir + '/' + e.name)
      else if (e.name.endsWith('.js')) n++
    }
  } catch {}
  return n
}
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'plk': 'plugincheck', 'plr': 'pluginmonitor', 'pth': 'pluginhealth', 'tplg': 'autoplugin' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  const act = (raw.split(/\s+/)[0] || '').toLowerCase()
  try {
    if (cmd === 'autoplugin') {
      if (act === 'on' || act === 'off') {
        setKey('autoplugin:enabled', act === 'on')
        return m.reply(`✅ Plugin Health Monitor: *${act === 'on' ? 'ON' : 'OFF'}*`)
      }
      return m.reply(`🔌 *Plugin Health Monitor*\nStatus: ${getKey('autoplugin:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nCek sekarang: ${usedPrefix}plugincheck\nDetail: ${usedPrefix}pluginhealth`)
    }
    const local = countJs('/root/wabot/plugins')
    const foreign = countJs('/root/wabot/plugins-foreign')
    const rewrite = countJs('/root/wabot/plugins-foreign/rara-rewrite')
    const mem = process.memoryUsage()
    const lines = [
      `🔌 *Plugin Check*`,
      `Plugin lokal: ${local} file .js`,
      `Plugin asing: ${foreign} file .js (termasuk rara-rewrite: ${rewrite})`,
      `Uptime bot: ${Math.floor(process.uptime() / 3600)}j ${Math.floor((process.uptime() % 3600) / 60)}m`,
      `RAM proses: ${(mem.rss / 1048576).toFixed(1)} MB · Heap: ${(mem.heapUsed / 1048576).toFixed(1)} MB`,
      `Node: ${process.version}`,
    ]
    if (cmd === 'pluginhealth') {
      let stateOk = false
      try { fs.readFileSync(STATE_FILE, 'utf8'); stateOk = true } catch {}
      lines.push(`State file owner-A: ${stateOk ? 'OK' : 'belum ada (dibuat saat ada pengaturan disimpan)'}`)
      lines.push(`Monitor: ${getKey('autoplugin:enabled', false) ? 'ON' : 'OFF'}`)
    }
    return m.reply(lines.join('\n'))
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoplugin',
  alias: ["plugincheck", "pluginhealth", "pluginmonitor", 'tplg', 'plk', 'pth', 'plr'],
  category: 'owner',
  description: 'Monitor kesehatan plugin bot (owner only)',
  usage: '.plugincheck | .autoplugin on/off',
  isOwner: true,
}
handler.command = ["autoplugin", "plugincheck", "pluginhealth", "pluginmonitor", "plk", "plr", "pth", "tplg"]
handler.help = ["plugincheck", "pluginhealth", "autoplugin on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler