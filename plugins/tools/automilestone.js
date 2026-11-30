// Migrated from plugins-foreign/rara-rewrite/rara-otherB-automilestone.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-automilestone.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-automilestone.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/automilestone.js): Umumkan milestone grup: on/off (owner), add <jenis> <angka> (jenis: member/pesan), list, del <nomor>, cek (progres menuju milestone), reset.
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
  name: 'automilestone',
  alias: ['automilestone', 'tmls'],
  category: 'smart',
  description: 'Pengumuman milestone grup',
  usage: '.automilestone <add|list|cek>'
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
  const sub = (args[0] || 'cek').toLowerCase()
  const cfg = groupCfg('automilestone', m.chat, { enabled: false, milestones: [] })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'on' || sub === 'enable') {
    if (needOwner()) return
    cfg.enabled = true; saveDb()
    return m.reply('🏆 Auto Milestone AKTIF! Pengumuman milestone otomatis (bila penjadwal/hook aktif).')
  }
  if (sub === 'off' || sub === 'disable') {
    if (needOwner()) return
    cfg.enabled = false; saveDb()
    return m.reply('🏆 Auto Milestone dimatikan.')
  }
  if (sub === 'add' || sub === 'tambah') {
    if (needOwner()) return
    const kind = (args[1] || '').toLowerCase()
    const target = parseInt(args[2] || '0', 10)
    if (!['member', 'pesan'].includes(kind) || !target || target < 1) return m.reply('❌ Format: ' + p + 'automilestone add <member|pesan> <angka>\nContoh: ' + p + 'automilestone add member 100')
    cfg.milestones.push({ kind, target, hit: false })
    saveDb()
    return m.reply('🏆 Milestone ditambah: ' + kind + ' mencapai ' + target)
  }
  if (sub === 'del' || sub === 'hapus') {
    if (needOwner()) return
    const idx = (parseInt(args[1] || '0', 10) || 0) - 1
    if (!cfg.milestones[idx]) return m.reply('❌ Milestone nomor itu tidak ada.')
    const gone = cfg.milestones.splice(idx, 1)[0]
    saveDb()
    return m.reply('🗑️ Milestone ' + gone.kind + ' ' + gone.target + ' dihapus.')
  }
  if (sub === 'list') {
    if (!cfg.milestones.length) return m.reply('🏆 Belum ada milestone. Tambah: ' + p + 'automilestone add <member|pesan> <angka>')
    let t = '🏆 *Milestone Grup*\n\n'
    cfg.milestones.forEach((mm, i) => { t += (i + 1) + '. ' + mm.kind + ' → ' + mm.target + (mm.hit ? ' ✅ tercapai' : '') + '\n' })
    return m.reply(t)
  }
  if (sub === 'reset') {
    if (needOwner()) return
    cfg.milestones.forEach((mm) => { mm.hit = false })
    saveDb()
    return m.reply('🏆 Semua milestone direset ke belum tercapai.')
  }
  const st = (autoStore().activity || {})[m.chat] || { total: 0, perUser: {} }
  const memberCount = Array.isArray(ctx.participants) ? ctx.participants.length : null
  let t = '🏆 *Cek Milestone*\n\n'
  t += 'Perintah tercatat: ' + (st.total || 0) + (memberCount !== null ? '\nMember grup: ' + memberCount : '') + '\n\n'
  if (!cfg.milestones.length) t += 'Belum ada milestone. Tambah: ' + p + 'automilestone add <member|pesan> <angka>'
  else cfg.milestones.forEach((mm, i) => {
    const cur = mm.kind === 'pesan' ? (st.total || 0) : (memberCount ?? 0)
    t += (i + 1) + '. ' + mm.kind + ' ' + cur + '/' + mm.target + (cur >= mm.target ? ' ✅ TERCAPAI!' : ' (' + Math.max(0, mm.target - cur) + ' lagi)') + '\n'
  })
  return m.reply(t)
}

handler.command = ['automilestone', 'tmls']
handler.help = ['.automilestone <add|list|cek>']
handler.tags = ['smart']
module.exports = handler