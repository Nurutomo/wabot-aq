// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autochurn.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autochurn.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autochurn.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Deteksi member tidak aktif (churn) dari data lastSeen bot (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function digitsOf(jid) { return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') }
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('autochurn:enabled', act === 'on')
      return m.reply(`✅ Auto-Churn Detection: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: deteksi berkala butuh data aktivitas + scheduler (belum dihubungkan); pakai .autochurn cek untuk cek manual.' : ''))
    }
    if (act === 'set') {
      const n = parseInt(a, 10)
      if (!n || n < 1 || n > 365) return m.reply('Hari 1-365.\nPakai: ' + usedPrefix + 'autochurn set <hari>')
      setKey('autochurn:days', n)
      return m.reply(`✅ Batas tidak aktif: ${n} hari.`)
    }
    if (act === 'status' || (!act && sub === '')) {
      return m.reply(`📉 *Auto-Churn Detection*\nStatus: ${getKey('autochurn:enabled', false) ? '🟢 ON' : '⚪ OFF'}\nBatas tidak aktif: ${getKey('autochurn:days', 30)} hari\n\nCek manual: ${usedPrefix}autochurn cek [hari]`)
    }
    if (act === 'cek') {
      const days = parseInt(a, 10) || getKey('autochurn:days', 30)
      const users = global.db?.data?.users || {}
      const entries = Object.entries(users)
      if (!entries.length) return m.reply('Tidak ada data user di database bot.')
      const withSeen = entries.filter(([, u]) => u?.lastSeen)
      if (!withSeen.length) return m.reply(`ℹ️ Database bot tidak menyimpan lastSeen untuk user mana pun, jadi churn tidak bisa dihitung.\nUser tercatat: ${entries.length}.\nLastSeen hanya tersedia bila bot mencatat aktivitas (saat ini tidak).`)
      const now = Date.now()
      const idle = withSeen
        .map(([k, u]) => ({ num: digitsOf(k), days: Math.floor((now - new Date(u.lastSeen).getTime()) / 86400000), name: u.name || '' }))
        .filter((x) => x.days >= days)
        .sort((p, q) => q.days - p.days)
      if (!idle.length) return m.reply(`✅ Tidak ada user tidak aktif ≥ ${days} hari (dari ${withSeen.length} user berdata lastSeen).`)
      return m.reply(`📉 *Churn Alert — tidak aktif ≥ ${days} hari (${idle.length} user):*\n` + idle.slice(0, 30).map((x) => `• ${x.num}${x.name ? ' (' + x.name + ')' : ''} — ${x.days} hari`).join('\n'))
    }
    return m.reply(`Pakai: ${usedPrefix}autochurn cek [hari] | ${usedPrefix}autochurn on/off | ${usedPrefix}autochurn set <hari>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autochurn',
  alias: ["churnalert", "churndetect", 'tchr', 'chu', 'chur'],
  category: 'owner',
  description: 'Deteksi member tidak aktif (churn) dari data lastSeen bot (owner only)',
  usage: '.autochurn cek [hari] | .autochurn set <hari>',
  isOwner: true,
}
handler.command = ["autochurn", "churnalert", "churndetect", "chu", "chur", "tchr"]
handler.help = ["autochurn cek [hari]", "autochurn on/off", "autochurn set <hari>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler