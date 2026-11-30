// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autorekap.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autorekap.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autorekap.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autorekap.js): Rekap aktivitas grup jam tertentu: on/off (owner), time <HH:MM>, now/kirim (rekap dari data aktivitas tercatat), reset, status.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Pengiriman otomatis & pelacakan pesan butuh hook pesan global yang tidak tersedia bagi plugin asing; rewrite ini menyimpan konfigurasi + menghitung dari aktivitas perintah yang terlihat, dan menyediakan pemicu manual (cek/now/kirim).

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
  name: 'autorekap',
  alias: ['autorekap', 'trk'],
  category: 'smart',
  description: 'Rekap aktivitas grup',
  usage: '.autorekap <on|off|now|reset>'
}
function autoStore(key) {
  const s = store()
  if (!s.auto) s.auto = {}
  return s.auto
}
function groupCfg(key, chat, def) {
  const a = autoStore()
  if (!a[key]) a[key] = {}
  if (!a[key][chat]) a[key][chat] = JSON.parse(JSON.stringify(def))
  return a[key][chat]
}
// Catat aktivitas yang terlihat (perintah yang dijalankan) — sebagian dari
// data aktivitas grup; hook pesan penuh tidak tersedia bagi plugin asing.
function noteActivity(chat, sender) {
  try {
    const a = autoStore()
    if (!a.activity) a.activity = {}
    if (!a.activity[chat]) a.activity[chat] = { total: 0, perUser: {}, lastSeen: {} }
    const st = a.activity[chat]
    st.total++
    st.perUser[sender] = (st.perUser[sender] || 0) + 1
    st.lastSeen[sender] = Date.now()
  } catch {}
}

function buildRecap(chat) {
  const st = (autoStore().activity || {})[chat] || { total: 0, perUser: {} }
  const top = Object.entries(st.perUser || {}).sort((a, b) => b[1] - a[1]).slice(0, 10)
  let t = '📊 *Rekap Aktivitas Grup*\n\nTotal perintah tercatat: ' + (st.total || 0) + '\nMember aktif: ' + Object.keys(st.perUser || {}).length + '\n\n*Teraktif:*\n'
  t += top.length ? top.map(([jid, n], i) => (i + 1) + '. @' + jid.split('@')[0] + ' — ' + n).join('\n') : '(belum ada data)'
  t += '\n\n_Hanya aktivitas perintah yang terlihat bot yang terhitung._'
  return t
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  noteActivity(m.chat, m.sender)
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'status').toLowerCase()
  const cfg = groupCfg('autorekap', m.chat, { enabled: false, time: '21:00' })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'on' || sub === 'enable') {
    if (needOwner()) return
    cfg.enabled = true; saveDb()
    return m.reply('📊 Auto Rekap AKTIF! Jam: ' + cfg.time + ' WIB (pengiriman otomatis bila penjadwal aktif).')
  }
  if (sub === 'off' || sub === 'disable') {
    if (needOwner()) return
    cfg.enabled = false; saveDb()
    return m.reply('📊 Auto Rekap dimatikan.')
  }
  if (sub === 'time' || sub === 'jam') {
    if (needOwner()) return
    if (!/^\d{1,2}:\d{2}$/.test(args[1] || '')) return m.reply('❌ Format: ' + p + 'autorekap time <HH:MM>')
    cfg.time = args[1]; saveDb()
    return m.reply('📊 Jam rekap diset: ' + cfg.time + ' WIB')
  }
  if (sub === 'now' || sub === 'kirim') return m.reply(buildRecap(m.chat))
  if (sub === 'reset') {
    if (needOwner()) return
    const a = autoStore()
    if (a.activity) delete a.activity[m.chat]
    saveDb()
    return m.reply('📊 Data aktivitas grup direset.')
  }
  return m.reply('📊 *Auto Rekap*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + ' • Jam: ' + cfg.time + ' WIB\n\n' + p + 'autorekap on/off • time <HH:MM> • now • reset')
}

handler.command = ['autorekap', 'trk']
handler.help = ['.autorekap <on|off|now|reset>']
handler.tags = ['smart']
module.exports = handler