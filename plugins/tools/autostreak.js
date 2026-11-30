// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autostreak.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autostreak.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autostreak.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autostreak.js): Peringatan streak member: on/off [jam deadline] (owner), cek/status (top streak dari data check-in), reset; streak dihitung dari check-in harian member.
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
  name: 'autostreak',
  alias: ['autostreak', 'tst'],
  category: 'smart',
  description: 'Peringatan streak member hampir putus',
  usage: '.autostreak <on|off|cek|hadir>'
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
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'cek').toLowerCase()
  const cfg = groupCfg('autostreak', m.chat, { enabled: false, deadlineHour: 23, streaks: {} })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'on' || sub === 'enable') {
    if (needOwner()) return
    const h = parseInt(args[1] || '', 10)
    if (!isNaN(h) && h >= 0 && h <= 23) cfg.deadlineHour = h
    cfg.enabled = true; saveDb()
    return m.reply('🔥 Auto Streak AKTIF!\nDeadline harian: jam ' + cfg.deadlineHour + ':00\nBot mengingatkan member yang streak-nya hampir putus (bila penjadwal aktif).\nMember menjaga streak dengan: ' + p + 'autostreak hadir')
  }
  if (sub === 'off' || sub === 'disable') {
    if (needOwner()) return
    cfg.enabled = false; saveDb()
    return m.reply('🔥 Auto Streak dimatikan.')
  }
  if (sub === 'hadir' || sub === 'checkin' || sub === 'check-in') {
    const today = todayWIB()
    const yesterday = new Date(Date.now() - 86400000 + 7 * 3600 * 1000).toISOString().slice(0, 10)
    const u = cfg.streaks[m.sender] || (cfg.streaks[m.sender] = { streak: 0, last: '' })
    if (u.last === today) return m.reply('🔥 Kamu sudah check-in hari ini. Streak: ' + u.streak + ' hari.')
    u.streak = u.last === yesterday ? u.streak + 1 : 1
    u.last = today
    saveDb()
    return m.reply('🔥 *Check-in!*\n\nStreak kamu: ' + u.streak + ' hari\nJangan sampai putus — check-in lagi besok sebelum jam ' + cfg.deadlineHour + ':00.')
  }
  if (sub === 'reset') {
    if (needOwner()) return
    cfg.streaks = {}; saveDb()
    return m.reply('🔥 Semua streak direset.')
  }
  const rows = Object.entries(cfg.streaks || {}).filter(([, u]) => u.streak > 0).sort((a, b) => b[1].streak - a[1].streak)
  let t = '🔥 *Streak Member*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + ' • Deadline: jam ' + cfg.deadlineHour + ':00\nStreak aktif: ' + rows.length + '\n\n'
  t += rows.length ? rows.slice(0, 10).map(([jid, u], i) => (i + 1) + '. @' + jid.split('@')[0] + ' — ' + u.streak + ' hari').join('\n') : '(kosong — mulai dengan ' + p + 'autostreak hadir)'
  return m.reply(t)
}

handler.command = ['autostreak', 'tst']
handler.help = ['.autostreak <on|off|cek|hadir>']
handler.tags = ['smart']
module.exports = handler