// Migrated from plugins-foreign/rara-rewrite/rara-otherA-timemachine.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-timemachine.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-timemachine.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aitimemachine.js): "on this day" — simpan
// momen penting grup, lihat yang terjadi hari ini di tahun-tahun lalu, list,
// hapus. Ditulis ulang dari nol dengan penyimpanan in-memory per grup (hilang
// saat restart).
const COMMANDS = ['aitimemachine', 'timemachine']

const config = {
  name: 'aitimemachine',
  alias: ['timemachine', 'tmmc', 'tie'],
  category: 'smart',
  description: 'Time machine grup — simpan momen & kenang hari ini di tahun lalu',
  usage: 'timemachine add <momen> | timemachine list | timemachine [today] | timemachine hapus <nomor>'
}

const timelines = new Map() // gid -> [{ text, ts, by }]
const isAdminLike = (m) => !!(m.isAdmin || m.isOwner || m.isROwner)
const fmtDate = (ts) => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const daysSince = (ts) => Math.floor((Date.now() - ts) / 86400000)

function getTimeline(gid) {
  if (!timelines.has(gid)) timelines.set(gid, [])
  return timelines.get(gid)
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const gid = m.chat
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const isGroup = !!m.isGroup || String(gid || '').endsWith('@g.us')
  if (!isGroup) {
    await m.reply('👥 Time machine hanya bisa dipakai di grup.')
    return
  }
  if (sub === 'add' || sub === 'tambah') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const event = args.slice(1).join(' ').trim()
    if (!event) {
      await m.reply(`Format: ${p}timemachine add <momen>\n💡 Contoh: ${p}timemachine add Grup capai 100 member`)
      return
    }
    getTimeline(gid).push({ text: event, ts: Date.now(), by: m.sender })
    await m.reply(`⏳ Momen tersimpan: ${event}\nTanggal: ${fmtDate(Date.now())}`)
    return
  }
  if (sub === 'list' || sub === 'remember' || sub === 'all') {
    const events = getTimeline(gid)
    if (!events.length) {
      await m.reply(`Belum ada momen tersimpan. Ketik ${p}timemachine add <momen>.`)
      return
    }
    const sorted = [...events].sort((a, b) => b.ts - a.ts)
    const list = sorted.map((e, i) => `${i + 1}. ${fmtDate(e.ts)} (${daysSince(e.ts)} hari lalu)\n   ${e.text}`).join('\n\n')
    await m.reply(`⏳ *TIMELINE GRUP*\n\n${list}`)
    return
  }
  if (sub === 'today' || sub === 'hariini' || !sub) {
    const events = getTimeline(gid)
    const now = new Date()
    const today = events.filter((e) => {
      const d = new Date(e.ts)
      return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() !== now.getFullYear()
    })
    if (!today.length) {
      await m.reply(
        `⏳ *HARI INI DI TAHUN LALU*\n\n` +
        `Tidak ada momen yang tercatat pada tanggal ini di tahun-tahun sebelumnya.\n` +
        `Simpan momen: ${p}timemachine add <momen>`
      )
      return
    }
    const list = today.map((e) => `• ${fmtDate(e.ts)} (${daysSince(e.ts)} hari lalu)\n  ${e.text}`).join('\n\n')
    await m.reply(`⏳ *HARI INI DI TAHUN LALU*\n\n${list}`)
    return
  }
  if (sub === 'hapus' || sub === 'delete') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const events = getTimeline(gid)
    const n = parseInt(args[1], 10)
    if (!n || n < 1 || n > events.length) {
      await m.reply(`Format: ${p}timemachine hapus <nomor>\nLihat nomor: ${p}timemachine list`)
      return
    }
    const sorted = [...events].sort((a, b) => b.ts - a.ts)
    const target = sorted[n - 1]
    timelines.set(gid, events.filter((e) => e !== target))
    await m.reply(`🗑️ Momen dihapus: ${target.text}`)
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal.\nKetik ${p}timemachine untuk "hari ini di tahun lalu".`)
}

handler.command = [...COMMANDS, "tie", "tmmc"]
handler.help = ['timemachine add <momen>', 'timemachine list', 'timemachine']
handler.tags = ['smart']

module.exports = handler