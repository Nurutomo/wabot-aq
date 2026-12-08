// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-antispamfitur.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-antispamfitur.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-antispamfitur.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/antispamfitur.js): .antispamfitur
// dm|gc on|off | dm|gc limit <n> | dm|gc window <detik> | dm|gc cooldown
// <detik> | status (owner only) — kelola batas pemakaian fitur per
// pengguna: maks panggilan dalam window waktu + cooldown. Default tiap
// scope: limit 5, window 30 detik, cooldown 60 detik. Pengaturan di
// memori proses (+ cermin global.db bila ada). CATATAN: penegakan hidup di
// middleware bot asal — di wabot plugin ini hanya mengelola pengaturannya.
const DEFAULT_SCOPE = { enabled: false, limit: 5, windowSec: 30, cooldownSec: 60 }
const STORE = new Map()

function load() {
  if (STORE.has('antispamFitur')) return STORE.get('antispamFitur')
  let saved = null
  try { saved = globalThis.db?.data?.settings?.antispamFitur || null } catch { /* abaikan */ }
  const s = {
    dm: { ...DEFAULT_SCOPE, ...(saved?.dm || {}) },
    gc: { ...DEFAULT_SCOPE, ...(saved?.gc || {}) }
  }
  STORE.set('antispamFitur', s)
  return s
}

function save(s) {
  STORE.set('antispamFitur', s)
  try { if (globalThis.db?.data?.settings) globalThis.db.data.settings.antispamFitur = s } catch { /* abaikan */ }
}

const config = {
  name: 'antispamfitur',
  alias: ['anr'],
  category: 'tools',
  description: 'Kelola anti-spam fitur DM/grup (owner only)',
  usage: '.antispamfitur <dm|gc> <on|off|limit|window|cooldown>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const scope = (args[0] || '').toLowerCase()
  const action = (args[1] || '').toLowerCase()
  const s = load()
  if (!scope || scope === 'help' || scope === 'status') {
    const fmt = (name, sc) => `${name}: ${sc.enabled ? 'AKTIF' : 'MATI'} | limit ${sc.limit}x / ${sc.windowSec}s | cooldown ${sc.cooldownSec}s`
    return m.reply(`🛡️ *Anti-Spam Fitur Status*\n\n${fmt('DM', s.dm)}\n${fmt('Grup', s.gc)}\n\nPerintah:\n${p}antispamfitur status — Lihat semua setting\n${p}antispamfitur dm on/off — DM fitur toggle\n${p}antispamfitur gc on/off — Grup fitur toggle\n${p}antispamfitur dm limit <n> — DM max panggilan (default 5)\n${p}antispamfitur dm window <s> — DM window detik (default 30)\n${p}antispamfitur dm cooldown <s> — DM cooldown detik (default 60)\n${p}antispamfitur gc limit <n> — Grup max panggilan (default 5)\n${p}antispamfitur gc window <s> — Grup window detik (default 30)\n${p}antispamfitur gc cooldown <s> — Grup cooldown detik (default 60)`)
  }
  if (scope !== 'dm' && scope !== 'gc') return m.reply(`❌ Scope tidak dikenal: ${scope}\nKetik ${p}antispamfitur help`)
  const sc = s[scope]
  const label = scope === 'dm' ? 'DM' : 'Grup'
  if (action === 'on') { sc.enabled = true; save(s); return m.reply(`🛡️ *Anti-Spam Fitur*\n\n${label} fitur diaktifkan!${scope === 'dm' ? ` (untuk grup: ${p}antispamfitur gc on)` : ''}`) }
  if (action === 'off') { sc.enabled = false; save(s); return m.reply(`🛡️ *Anti-Spam Fitur*\n\n${label} fitur dimatikan!`) }
  if (action === 'limit') {
    const val = parseInt(args[2], 10)
    if (!val || val < 1 || val > 50) return m.reply(`❌ Limit 1-50!\nContoh: ${p}antispamfitur ${scope} limit 10`)
    sc.limit = val; save(s)
    return m.reply(`🛡️ ${label} limit: ${val}x`)
  }
  if (action === 'window') {
    const val = parseInt(args[2], 10)
    if (!val || val < 5 || val > 600) return m.reply(`❌ Window 5-600 detik!\nContoh: ${p}antispamfitur ${scope} window 60`)
    sc.windowSec = val; save(s)
    return m.reply(`🛡️ ${label} window: ${val}s`)
  }
  if (action === 'cooldown') {
    const val = parseInt(args[2], 10)
    if (!val || val < 5 || val > 600) return m.reply(`❌ Cooldown 5-600 detik!\nContoh: ${p}antispamfitur ${scope} cooldown 120`)
    sc.cooldownSec = val; save(s)
    return m.reply(`🛡️ ${label} cooldown: ${val}s`)
  }
  return m.reply(`❌ Sub-perintah tidak dikenal.\nKetik ${p}antispamfitur help`)
}

handler.command = ['antispamfitur', 'anr']
handler.help = ['antispamfitur <dm|gc> <on|off|limit|window|cooldown>']
handler.tags = ['tools']

module.exports = handler