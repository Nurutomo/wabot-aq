// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autocountdown.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autocountdown.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autocountdown.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autocountdown.js): Hitung mundur acara grup: add <nama> <YYYY-MM-DD> (owner), del <nomor>, list/cek (sisa hari tiap acara); notifikasi H-7/H-3/H-1/H-day dicatat sebagai pengingat.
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
  name: 'autocountdown',
  alias: ['autocountdown', 'tcn'],
  category: 'smart',
  description: 'Hitung mundur acara grup',
  usage: '.autocountdown <add|list|del|cek>'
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

function daysUntil(dateStr) {
  const target = new Date(dateStr + 'T00:00:00+07:00')
  return Math.ceil((target.getTime() - Date.now()) / 86400000)
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'list').toLowerCase()
  const cfg = groupCfg('autocountdown', m.chat, { events: [] })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'add' || sub === 'tambah') {
    if (needOwner()) return
    const dateStr = args[args.length - 1] || ''
    const name = args.slice(1, -1).join(' ').trim()
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return m.reply('❌ Format: ' + p + 'autocountdown add <nama> <YYYY-MM-DD>\nContoh: ' + p + 'autocountdown add Reuni Akbar 2026-12-20')
    cfg.events.push({ name, date: dateStr, id: Date.now() })
    saveDb()
    const days = daysUntil(dateStr)
    return m.reply('⏳ *Event ditambahkan!*\n\nNama: ' + name + '\nTanggal: ' + dateStr + '\nHari lagi: ' + (days > 0 ? days : 'sudah lewat') + '\n\nPengingat otomatis: H-7, H-3, H-1, dan hari-H (bila penjadwal aktif).')
  }
  if (sub === 'del' || sub === 'hapus') {
    if (needOwner()) return
    const idx = (parseInt(args[1] || '0', 10) || 0) - 1
    if (!cfg.events[idx]) return m.reply('❌ Event nomor itu tidak ada.')
    const gone = cfg.events.splice(idx, 1)[0]
    saveDb()
    return m.reply('🗑️ Event "' + gone.name + '" dihapus.')
  }
  if (!cfg.events.length) return m.reply('⏳ *Auto Countdown*\n\nBelum ada event.\nTambah: ' + p + 'autocountdown add <nama> <YYYY-MM-DD>')
  let text = '⏳ *Hitung Mundur Grup*\n\n'
  cfg.events.forEach((e, i) => {
    const days = daysUntil(e.date)
    const mark = days === 7 || days === 3 || days === 1 || days === 0 ? ' 🔔' : ''
    text += (i + 1) + '. ' + e.name + ' — ' + e.date + ' (' + (days > 0 ? days + ' hari lagi' : days === 0 ? 'HARI INI!' : 'sudah lewat') + ')' + mark + '\n'
  })
  return m.reply(text)
}

handler.command = ['autocountdown', 'tcn']
handler.help = ['.autocountdown <add|list|del|cek>']
handler.tags = ['smart']
module.exports = handler