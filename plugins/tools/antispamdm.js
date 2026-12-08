// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-antispamdm.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-antispamdm.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-antispamdm.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/antispamdm.js): .antispamdm on|off|
// status|limit <n>|window <detik>|warn <n>|mute <menit> (owner only) —
// kelola pengaturan anti-spam DM: batas pesan per window, maks peringatan
// sebelum mute, durasi mute. Pengaturan disimpan di memori proses (dan
// dicerminkan ke global.db bila tersedia). CATATAN: penegakan (warn/mute
// otomatis) hidup di middleware bot asal, bukan di plugin ini — di wabot
// plugin ini hanya mengelola pengaturannya; penegakan belum terhubung.
const DEFAULTS = { enabled: false, limit: 10, windowMs: 10000, maxWarn: 3, muteMin: 5 }
const STORE = new Map()

function load() {
  if (STORE.has('antispamDM')) return STORE.get('antispamDM')
  let saved = null
  try { saved = globalThis.db?.data?.settings?.antispamDM || globalThis.global?.db?.data?.settings?.antispamDM || null } catch { /* abaikan */ }
  const s = { ...DEFAULTS, ...(saved || {}) }
  STORE.set('antispamDM', s)
  return s
}

function save(s) {
  STORE.set('antispamDM', s)
  try {
    if (globalThis.db?.data?.settings) globalThis.db.data.settings.antispamDM = s
  } catch { /* abaikan */ }
}

const config = {
  name: 'antispamdm',
  alias: ['anm'],
  category: 'tools',
  description: 'Kelola anti-spam DM (owner only)',
  usage: '.antispamdm <on|off|status|limit|window|warn|mute>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const action = (args[0] || '').toLowerCase()
  if (!action || action === 'help' || action === 'bantuan') {
    return m.reply(`🛡️ *Anti-Spam DM*\n\nSistem perlindungan bot dari spam di private chat.\n\nPerintah tersedia:\n\n${p}antispamdm on — Aktifkan anti-spam DM\n${p}antispamdm off — Matikan anti-spam DM\n${p}antispamdm status — Lihat pengaturan saat ini\n${p}antispamdm limit <jumlah> — Max pesan per window (default 10)\n${p}antispamdm window <detik> — Window waktu tracking (default 10s)\n${p}antispamdm warn <jumlah> — Max peringatan sebelum mute (default 3)\n${p}antispamdm mute <menit> — Durasi mute (default 5 menit)\n\nCara kerja:\nUser kirim > limit pesan dalam window waktu -> Warn 1, 2, 3... -> Mute X menit\nOwner selalu bypass.`)
  }
  const s = load()
  if (action === 'on') { s.enabled = true; save(s); return m.reply(`🛡️ *Anti-Spam DM*\n\nAnti-spam DM diaktifkan!\n\nLimit: ${s.limit} pesan per ${s.windowMs / 1000}s\nMax warning: ${s.maxWarn}x\nMute: ${s.muteMin} menit`) }
  if (action === 'off') { s.enabled = false; save(s); return m.reply('🛡️ *Anti-Spam DM*\n\nAnti-spam DM dimatikan!') }
  if (action === 'status' || action === 'info') {
    return m.reply(`🛡️ *Anti-Spam DM Status*\n\nStatus: ${s.enabled ? 'AKTIF' : 'MATI'}\nLimit: ${s.limit} pesan\nWindow: ${s.windowMs / 1000} detik\nMax warning: ${s.maxWarn}x\nMute duration: ${s.muteMin} menit`)
  }
  if (action === 'limit') {
    const val = parseInt(args[1], 10)
    if (!val || val < 3 || val > 50) return m.reply(`❌ Nilai limit harus 3-50!\n\nContoh: ${p}antispamdm limit 15`)
    s.limit = val; save(s)
    return m.reply(`🛡️ Limit diatur ke ${val} pesan per window.`)
  }
  if (action === 'window') {
    const val = parseInt(args[1], 10)
    if (!val || val < 3 || val > 120) return m.reply(`❌ Window harus 3-120 detik!\n\nContoh: ${p}antispamdm window 15`)
    s.windowMs = val * 1000; save(s)
    return m.reply(`🛡️ Window diatur ke ${val} detik.`)
  }
  if (action === 'warn') {
    const val = parseInt(args[1], 10)
    if (!val || val < 1 || val > 10) return m.reply(`❌ Max warning harus 1-10!\n\nContoh: ${p}antispamdm warn 5`)
    s.maxWarn = val; save(s)
    return m.reply(`🛡️ Max warning diatur ke ${val}x.`)
  }
  if (action === 'mute') {
    const val = parseInt(args[1], 10)
    if (!val || val < 1 || val > 1440) return m.reply(`❌ Mute duration 1-1440 menit!\n\nContoh: ${p}antispamdm mute 10`)
    s.muteMin = val; save(s)
    return m.reply(`🛡️ Mute duration diatur ke ${val} menit.`)
  }
  return m.reply(`❌ Perintah tidak dikenal: ${action}\nKetik ${p}antispamdm help untuk panduan.`)
}

handler.command = ['antispamdm', 'anm']
handler.help = ['antispamdm <on|off|status|limit|window|warn|mute>']
handler.tags = ['tools']

module.exports = handler