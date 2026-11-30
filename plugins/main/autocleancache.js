// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autocleancache.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autocleancache.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autocleancache.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/bot/autocleancache.js): Bersihkan file temp bot (owner): on/off [interval], status, now; pembersihan hanya menyasar file temp pola aman yang tidak diakses >1 jam, tidak pernah menyentuh folder audit.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi membersihkan tmp/logs/downloads/.cache milik Rara; di bot ini tmp/ berisi arsip audit yang wajib dipertahankan — rewrite ini membatasi ke file *.tmp/*.part dan pola temp unduhan di os.tmpdir() + /root/wabot/tmp tingkat atas saja.

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'autocleancache',
  alias: ['autocleancache', 'tcl'],
  category: 'bot',
  description: 'Bersihkan cache & file temp bot',
  usage: '.autocleancache [on|off|status|now]'
}

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

function fmtSize(bytes) {
  if (bytes < 1024) return bytes + 'B'
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + 'KB'
  return (bytes / 1048576).toFixed(1) + 'MB'
}
function fmtAgo(iso) {
  if (!iso) return 'Belum pernah'
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 60000) return 'Baru saja'
  if (diff < 3600000) return Math.floor(diff / 60000) + ' menit lalu'
  if (diff < 86400000) return Math.floor(diff / 3600000) + ' jam lalu'
  return Math.floor(diff / 86400000) + ' hari lalu'
}
const SAFE_NAME = /^(raraB_|vol_|anchor_|tmp|dl_)|\.(tmp|part|cache)$/i
function cleanOnce() {
  const dirs = [os.tmpdir(), '/root/wabot/tmp']
  const cutoff = Date.now() - 3600000
  let removed = 0
  let freed = 0
  for (const dir of dirs) {
    let entries = []
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { continue }
    for (const e of entries) {
      if (!e.isFile() || !SAFE_NAME.test(e.name)) continue
      const fp = path.join(dir, e.name)
      try {
        const st = fs.statSync(fp)
        if (st.mtimeMs < cutoff) { fs.unlinkSync(fp); removed++; freed += st.size }
      } catch {}
    }
  }
  return { removed, freed }
}
let timer = null
function applyTimer() {
  try {
    const s = store()
    const cfg = (s.autocleancache ||= { enabled: false, intervalMs: 3600000, lastClean: '' })
    if (timer) { clearInterval(timer); timer = null }
    if (cfg.enabled) {
      timer = setInterval(() => {
        try {
          const r = cleanOnce()
          const s2 = store()
          const c2 = (s2.autocleancache ||= {})
          c2.lastClean = new Date().toISOString()
          c2.lastRemoved = r.removed
          saveDb()
        } catch {}
      }, cfg.intervalMs)
      if (timer.unref) timer.unref()
    }
  } catch {}
}
function parseInterval(text) {
  const m = String(text || '').match(/(\d+)\s*(minute|minutes|hour|hours|menit|jam)/i)
  if (!m) return null
  const n = parseInt(m[1], 10)
  const ms = /hour|jam/i.test(m[2]) ? n * 3600000 : n * 60000
  if (ms < 60000 || ms > 86400000) return null
  return { ms, str: n + ' ' + (/hour|jam/i.test(m[2]) ? 'jam' : 'menit') }
}

async function handler(m, ctx = {}) {
  if (!ctx.isOwner && !ctx.isROwner) return m.reply('❌ Khusus owner bot.')
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const action = (args[0] || '').toLowerCase()
  const s = store()
  const cfg = (s.autocleancache ||= { enabled: false, intervalMs: 3600000, intervalStr: '1 jam', lastClean: '' })
  if (!action) {
    cfg.enabled = !cfg.enabled
    saveDb(); applyTimer()
    return m.reply('🧹 Auto Clean Cache: *' + (cfg.enabled ? 'ON' : 'OFF') + '*\n\nInterval: ' + (cfg.intervalStr || '1 jam') + '\nTarget: file temp pola aman di os.tmpdir() + /root/wabot/tmp\nFile yang belum diakses >1 jam akan dihapus.')
  }
  if (action === 'on') {
    const parsed = args.length >= 2 ? parseInterval(args.slice(1).join(' ')) : null
    if (parsed) { cfg.intervalMs = parsed.ms; cfg.intervalStr = parsed.str }
    cfg.enabled = true
    saveDb(); applyTimer()
    return m.reply('🧹 Auto Clean Cache: *ON*\n\nInterval: ' + (cfg.intervalStr || '1 jam') + '\nTarget: file temp pola aman\nAtur interval: ' + p + 'autocleancache 30 minutes')
  }
  if (action === 'off') {
    cfg.enabled = false
    saveDb(); applyTimer()
    return m.reply('🧹 Auto Clean Cache: *OFF*\n\nCache tidak akan dibersihkan otomatis.')
  }
  if (action === 'status') {
    return m.reply('🧹 *Auto Clean Cache*\n\nStatus: ' + (cfg.enabled ? 'ON' : 'OFF') + '\nInterval: ' + (cfg.intervalStr || '1 jam') + '\nTerakhir dibersihkan: ' + fmtAgo(cfg.lastClean) + (cfg.lastRemoved !== undefined ? '\nFile terakhir dihapus: ' + cfg.lastRemoved : ''))
  }
  if (action === 'now') {
    const r = cleanOnce()
    cfg.lastClean = new Date().toISOString()
    cfg.lastRemoved = r.removed
    saveDb()
    return m.reply('🧹 *Pembersihan selesai*\n\nFile dihapus: ' + r.removed + '\nRuang dibebaskan: ' + fmtSize(r.freed))
  }
  const parsed = parseInterval(args.join(' '))
  if (parsed) {
    cfg.intervalMs = parsed.ms; cfg.intervalStr = parsed.str
    saveDb(); applyTimer()
    return m.reply('🧹 Interval dibersihkan diset: ' + parsed.str + ' (status: ' + (cfg.enabled ? 'ON' : 'OFF') + ')')
  }
  return m.reply('🧹 *Auto Clean Cache*\n\n' + p + 'autocleancache on/off/status/now\n' + p + 'autocleancache 30 minutes — atur interval')
}
try { applyTimer() } catch {}

handler.command = ['autocleancache', 'tcl']
handler.help = ['.autocleancache [on|off|status|now]']
handler.tags = ['bot']
module.exports = handler