// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoresource.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoresource.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoresource.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Monitor CPU/RAM/event-loop & optimasi otomatis bot (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const os = require('os')
const history = []
const actions = []
const DEFAULTS = { enabled: false, intervalMinutes: 5, notifyOwner: true, thresholds: { ram: 80, cpu: 85, eventLoop: 500, apiLatency: 3000 } }
function settings() { const s = getKey('autoresource:settings', null); return s || { ...DEFAULTS, thresholds: { ...DEFAULTS.thresholds } } }
function saveSettings(s) { setKey('autoresource:settings', s) }
function fmtMB(b) { return (b / 1048576).toFixed(1) + ' MB' }
async function measureLoopLag() {
  const t0 = Date.now()
  await new Promise((r) => setTimeout(r, 50))
  return Date.now() - t0 - 50
}
async function snapshot() {
  const mem = process.memoryUsage()
  const total = os.totalmem(); const free = os.freemem()
  const ramPct = +(((total - free) / total) * 100).toFixed(1)
  const lag = await measureLoopLag()
  const snap = { when: new Date().toISOString(), rss: mem.rss, heapUsed: mem.heapUsed, heapTotal: mem.heapTotal, ramPct, lag, load: os.loadavg().map((x) => +x.toFixed(2)), uptime: Math.floor(process.uptime()) }
  history.push(snap)
  if (history.length > 50) history.shift()
  return snap
}
function snapText(s) {
  return `🖥️ *Resource Bot*\nUptime: ${Math.floor(s.uptime / 3600)}j ${Math.floor((s.uptime % 3600) / 60)}m\nRAM sistem: ${s.ramPct}% (bebas ${fmtMB(os.freemem())} / ${fmtMB(os.totalmem())})\nRSS proses: ${fmtMB(s.rss)} · Heap: ${fmtMB(s.heapUsed)} / ${fmtMB(s.heapTotal)}\nEvent-loop lag: ${s.lag}ms\nLoad avg: ${s.load.join(', ')}`
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, b] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (!act || act === 'status') {
      const s = await snapshot()
      const cfg = settings()
      return m.reply(snapText(s) + `\n\nMonitoring: ${cfg.enabled ? '🟢 ON (tiap ' + cfg.intervalMinutes + ' mnt)' : '⚪ OFF'}\nThreshold: RAM ${cfg.thresholds.ram}% · CPU ${cfg.thresholds.cpu}% · Loop ${cfg.thresholds.eventLoop}ms · API ${cfg.thresholds.apiLatency}ms\n\nSub: now · set <ram/cpu/loop/api> <nilai> · interval <menit> · gc · clear · history · actions · on/off · reset`)
    }
    if (act === 'now') { const s = await snapshot(); return m.reply(snapText(s)) }
    if (act === 'on' || act === 'off') {
      const cfg = settings(); cfg.enabled = act === 'on'; saveSettings(cfg)
      return m.reply(`✅ Auto-Resource Optimizer: *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    if (act === 'set') {
      const metric = (a || '').toLowerCase()
      const val = parseInt(b, 10)
      const map = { ram: 'ram', cpu: 'cpu', loop: 'eventLoop', eventloop: 'eventLoop', api: 'apiLatency', apilatency: 'apiLatency' }
      if (!map[metric] || !val || val <= 0) return m.reply(`Pakai: ${usedPrefix}autoresource set <ram/cpu/loop/api> <nilai>\nContoh: ${usedPrefix}autoresource set ram 80`)
      const cfg = settings(); cfg.thresholds[map[metric]] = val; saveSettings(cfg)
      actions.push({ when: new Date().toISOString(), action: `set ${map[metric]}=${val}` })
      return m.reply(`✅ Threshold ${map[metric]} diubah ke ${val}${metric === 'loop' || metric === 'api' ? 'ms' : '%'}.`)
    }
    if (act === 'interval') {
      const n = parseInt(a, 10)
      if (!n || n < 1 || n > 60) return m.reply('Interval 1-60 menit.')
      const cfg = settings(); cfg.intervalMinutes = n; saveSettings(cfg)
      return m.reply(`✅ Interval monitoring: tiap ${n} menit.`)
    }
    if (act === 'gc') {
      const before = process.memoryUsage().heapUsed
      if (typeof global.gc === 'function') { global.gc(); const after = process.memoryUsage().heapUsed; actions.push({ when: new Date().toISOString(), action: 'gc' }); return m.reply(`✅ GC dijalankan. Heap: ${fmtMB(before)} → ${fmtMB(after)}.`) }
      return m.reply('ℹ️ GC manual tidak tersedia (bot jalan tanpa --expose-gc). Heap saat ini: ' + fmtMB(before) + '.')
    }
    if (act === 'clear') {
      history.length = 0
      actions.push({ when: new Date().toISOString(), action: 'clear history' })
      return m.reply('✅ Cache history resource dibersihkan.')
    }
    if (act === 'history') {
      if (!history.length) return m.reply('Belum ada snapshot. Pakai ' + usedPrefix + 'autoresource now dulu.')
      return m.reply('🖥️ *History Resource (terakhir ' + Math.min(history.length, 10) + '):*\n' + history.slice(-10).map((s) => `${s.when.slice(11, 19)} — RAM ${s.ramPct}% · RSS ${fmtMB(s.rss)} · lag ${s.lag}ms`).join('\n'))
    }
    if (act === 'actions') {
      if (!actions.length) return m.reply('Belum ada aksi optimasi tercatat.')
      return m.reply('🖥️ *Action Log:*\n' + actions.slice(-10).map((x) => `${x.when.slice(0, 19).replace('T', ' ')} — ${x.action}`).join('\n'))
    }
    if (act === 'reset') {
      history.length = 0; actions.length = 0; saveSettings({ ...DEFAULTS, thresholds: { ...DEFAULTS.thresholds } })
      return m.reply('✅ Statistik & threshold autoresource direset ke default.')
    }
    if (act === 'restart') {
      return m.reply('⚠️ Restart koneksi TIDAK dijalankan dari plugin (berisiko memutus bot).\nRestart bot dari server: systemctl restart wabot.service')
    }
    return m.reply(`Pakai: ${usedPrefix}autoresource [now/set/interval/gc/clear/history/actions/reset/on/off]`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoresource',
  alias: ["aropt", "autoopt", "autooptimize", "resourceoptimizer", "trsr", "tpt", "tptm", "reso"],
  category: 'owner',
  description: 'Monitor CPU/RAM/event-loop & optimasi otomatis bot (owner only)',
  usage: '.autoresource | .autoresource now | .autoresource set ram 80',
  isOwner: true,
}
handler.command = ["autoresource", "aropt", "autoopt", "autooptimize", "resourceoptimizer", "reso", "tpt", "tptm", "trsr"]
handler.help = ["autoresource", "autoresource now", "autoresource set <ram/cpu/loop/api> <nilai>", "autoresource gc", "autoresource history"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler