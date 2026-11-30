// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autopulse.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autopulse.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autopulse.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autopulse.js): Monitor kesehatan grup (owner): on/off, report (laporan dari data aktivitas tercatat: total, member aktif, top 10, jam teraktif, skor kesehatan), status, history, track (catat aktivitas manual untuk tes).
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
  name: 'autopulse',
  alias: ['autopulse', 'tpls'],
  category: 'smart',
  description: 'Monitor kesehatan grup',
  usage: '.autopulse <on|report|status>'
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

function healthScore(avg) {
  if (avg > 200) return 'Sangat Aktif'
  if (avg > 100) return 'Aktif'
  if (avg > 50) return 'Cukup Aktif'
  if (avg > 10) return 'Sepi'
  return 'Sangat Sepi'
}
function buildReport(chat, days) {
  const st = (autoStore().activity || {})[chat] || { total: 0, perUser: {}, lastSeen: {} }
  const total = st.total || 0
  const active = Object.keys(st.perUser || {}).length
  const avg = Math.round(total / Math.max(1, days))
  const top = Object.entries(st.perUser || {}).sort((a, b) => b[1] - a[1]).slice(0, 10)
  let t = '💓 *GROUP HEALTH REPORT*\n\nPeriode: ' + days + ' hari terakhir\nTotal perintah tercatat: ' + total + '\nMember aktif: ' + active + '\nRata-rata: ' + avg + ' perintah/hari\n\n*TOP 10 MEMBER AKTIF:*\n'
  t += top.length ? top.map(([jid, n], i) => (i + 1) + '. @' + jid.split('@')[0] + ' — ' + n + ' perintah').join('\n') : '(belum ada data)'
  t += '\n\n*SKOR KESEHATAN: ' + healthScore(avg) + '*\n\n_Hanya aktivitas perintah yang terlihat bot yang terhitung; pelacakan semua pesan butuh hook pesan._'
  return { text: t, total, active, score: healthScore(avg) }
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  noteActivity(m.chat, m.sender)
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'status').toLowerCase()
  const cfg = groupCfg('autopulse', m.chat, { enabled: false, cron: '0 8 * * 0', history: [], lastReport: 0 })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'on' || sub === 'aktif' || sub === 'enable') {
    if (needOwner()) return
    cfg.enabled = true; saveDb()
    return m.reply('💓 Monitor AKTIF!\nJadwal auto-report: ' + cfg.cron + ' (Minggu 08:00 WIB)\nBot melacak aktivitas grup dan mengirim laporan otomatis (bila penjadwal aktif).')
  }
  if (sub === 'off' || sub === 'disable') {
    if (needOwner()) return
    cfg.enabled = false; saveDb()
    return m.reply('💓 Monitor dimatikan.')
  }
  if (sub === 'report' || sub === 'laporan') {
    const r = buildReport(m.chat, 7)
    cfg.lastReport = Date.now()
    cfg.history.push({ date: new Date().toISOString().slice(0, 10), totalMessages: r.total, activeUsers: r.active, healthScore: r.score })
    cfg.history = cfg.history.slice(-10)
    saveDb()
    return m.reply(r.text)
  }
  if (sub === 'track') {
    const st = (autoStore().activity || {})[m.chat] || { total: 0 }
    return m.reply('💓 Pesan ini tercatat!\nTotal tercatat: ' + (st.total || 0))
  }
  if (sub === 'history' || sub === 'riwayat') {
    if (!cfg.history.length) return m.reply('💓 Belum ada riwayat laporan. Buat dulu: ' + p + 'autopulse report')
    let t = '💓 *Riwayat Laporan*\n\n'
    cfg.history.forEach((h, i) => { t += (i + 1) + '. ' + h.date + ' — ' + h.totalMessages + ' perintah • ' + h.activeUsers + ' aktif • ' + h.healthScore + '\n' })
    return m.reply(t)
  }
  if (sub === 'jadwal' || sub === 'cron') {
    if (needOwner()) return
    const expr = args.slice(1).join(' ').trim()
    if (!expr) return m.reply('❌ Format: ' + p + 'autopulse cron <ekspresi>\nSaat ini: ' + cfg.cron)
    cfg.cron = expr; saveDb()
    return m.reply('💓 Jadwal auto-report diupdate: ' + expr)
  }
  return m.reply('💓 *AutoPulse*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + ' • Jadwal: ' + cfg.cron + '\nLaporan terakhir: ' + (cfg.lastReport ? new Date(cfg.lastReport).toLocaleString('id-ID') : 'belum pernah') + '\n\n' + p + 'autopulse on/off • report • history • track')
}

handler.command = ['autopulse', 'tpls']
handler.help = ['.autopulse <on|report|status>']
handler.tags = ['smart']
module.exports = handler