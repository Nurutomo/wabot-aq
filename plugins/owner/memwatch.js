// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-memwatch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-memwatch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-memwatch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Watchdog memori bot (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

let timer = null
function cfg() { return getKey('memwatch:cfg', { limitMB: 512, enabled: false, arm: false }) }
function saveCfg(c) { setKey('memwatch:cfg', c) }
function checkOnce() {
  const c = cfg()
  const rssMB = process.memoryUsage().rss / 1048576
  if (rssMB > c.limitMB) {
    console.warn(`[memwatch] RAM ${rssMB.toFixed(0)} MB melewati batas ${c.limitMB} MB`)
    setKey('memwatch:lastAlert', new Date().toISOString())
    if (c.arm) { console.error('[memwatch] batas terlampaui & ARM aktif — process.exit(1)'); process.exit(1) }
  }
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'set') {
      const n = parseInt(a, 10)
      if (!n || n < 128 || n > 8192) return m.reply('Batas 128-8192 MB.\nPakai: ' + usedPrefix + 'memwatch set <MB>')
      const c = cfg(); c.limitMB = n; saveCfg(c)
      return m.reply(`✅ Batas memori watchdog: ${n} MB.`)
    }
    if (act === 'on' || act === 'off') {
      const c = cfg(); c.enabled = act === 'on'; saveCfg(c)
      if (act === 'on' && !timer) timer = setInterval(checkOnce, 5 * 60000)
      if (act === 'off' && timer) { clearInterval(timer); timer = null }
      return m.reply(`✅ Memory Watchdog: *${act === 'on' ? 'ON (cek tiap 5 menit, peringatan saja)' : 'OFF'}*`)
    }
    if (act === 'arm') {
      const c = cfg(); c.arm = true; c.enabled = true; saveCfg(c)
      if (!timer) timer = setInterval(checkOnce, 5 * 60000)
      return m.reply(`⚠️ ARM AKTIF: bila RAM melewati ${c.limitMB} MB, bot akan dimatikan otomatis (process.exit) agar bisa di-restart service.\nNonaktifkan: ${usedPrefix}memwatch disarm`)
    }
    if (act === 'disarm') {
      const c = cfg(); c.arm = false; saveCfg(c)
      return m.reply('✅ ARM dimatikan — watchdog hanya memberi peringatan.')
    }
    if (act === 'status' || !act) {
      const c = cfg()
      const mem = process.memoryUsage()
      return m.reply(`🧠 *Memory Watchdog*\nStatus: ${c.enabled ? '🟢 ON' : '⚪ OFF'} · ARM (auto-exit): ${c.arm ? '🔴 AKTIF' : 'tidak'}\nBatas: ${c.limitMB} MB\nRSS saat ini: ${(mem.rss / 1048576).toFixed(1)} MB · Heap: ${(mem.heapUsed / 1048576).toFixed(1)} MB\nAlert terakhir: ${getKey('memwatch:lastAlert', '(belum ada)')}\n\nAtur: ${usedPrefix}memwatch set <MB> · ${usedPrefix}memwatch on/off`)
    }
    return m.reply(`Pakai: ${usedPrefix}memwatch status/set/on/off/arm/disarm`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'memwatch',
  alias: ["memlimit", "memorywatch", "memw", "meml", "mmr"],
  category: 'owner',
  description: 'Watchdog memori bot (owner only)',
  usage: '.memwatch status | .memwatch set <MB>',
  isOwner: true,
}
handler.command = ["memwatch", "memlimit", "memorywatch", "meml", "memw", "mmr"]
handler.help = ["memwatch status", "memwatch set <MB>", "memwatch on/off", "memwatch arm"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler