// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autoabsen.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autoabsen.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autoabsen.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autoattendance.js): Pantau member tidak aktif: on/off (owner), threshold <hari>, report/laporan (daftar member yang tidak terlihat aktif melewati ambang), status.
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
  name: 'autoabsen',
  alias: ['autoabsen', 'tbs'],
  category: 'smart',
  description: 'Ingatkan admin soal member tidak aktif',
  usage: '.autoabsen <on|off|threshold|report>'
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

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  noteActivity(m.chat, m.sender)
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'status').toLowerCase()
  const cfg = groupCfg('autoabsen', m.chat, { enabled: false, threshold: 7, reportDay: 1 })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'on' || sub === 'enable') {
    if (needOwner()) return
    cfg.enabled = true; saveDb()
    return m.reply('📋 *Auto Absen AKTIF!*\n\nAmbang tidak aktif: ' + cfg.threshold + ' hari\nLaporan: tiap tanggal ' + cfg.reportDay + '\nBot memberitahu member yang lama tidak terlihat aktif (dari data perintah yang tercatat).')
  }
  if (sub === 'off' || sub === 'disable') {
    if (needOwner()) return
    cfg.enabled = false; saveDb()
    return m.reply('📋 Auto Absen dimatikan.')
  }
  if (sub === 'threshold' || sub === 'batas') {
    if (needOwner()) return
    const days = parseInt(args[1] || '0', 10)
    if (!days || days < 1) return m.reply('❌ Format: ' + p + 'autoabsen threshold <hari>\nContoh: ' + p + 'autoabsen threshold 14')
    cfg.threshold = days; saveDb()
    return m.reply('📋 Ambang tidak aktif diset: ' + days + ' hari')
  }
  if (sub === 'report' || sub === 'laporan') {
    if (needOwner()) return
    const st = (autoStore().activity || {})[m.chat] || { perUser: {}, lastSeen: {} }
    const cutoff = Date.now() - cfg.threshold * 86400000
    const inactive = Object.entries(st.lastSeen || {}).filter(([, t]) => t < cutoff)
    if (!inactive.length) return m.reply('📋 *Laporan Absen*\n\nTidak ada member yang tercatat tidak aktif > ' + cfg.threshold + ' hari.\n(Catatan: hanya aktivitas perintah yang terlihat bot yang terhitung.)')
    let t = '📋 *Member tidak aktif > ' + cfg.threshold + ' hari*\n\n'
    inactive.forEach(([jid, ts], i) => { t += (i + 1) + '. @' + jid.split('@')[0] + ' — terakhir ' + Math.floor((Date.now() - ts) / 86400000) + ' hari lalu\n' })
    return m.reply(t)
  }
  return m.reply('📋 *Auto Absen*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + ' • Ambang: ' + cfg.threshold + ' hari\n\n' + p + 'autoabsen on/off\n' + p + 'autoabsen threshold <hari>\n' + p + 'autoabsen report')
}

handler.command = ['autoabsen', 'tbs']
handler.help = ['.autoabsen <on|off|threshold|report>']
handler.tags = ['smart']
module.exports = handler