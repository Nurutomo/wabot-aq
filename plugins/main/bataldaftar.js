// Migrated from plugins-foreign/rara-rewrite/rara-otherB-bataldaftar.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-bataldaftar.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-bataldaftar.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/user/cancelregistration.js): Batalkan pendaftaran: bila pengguna sudah terdaftar di bot ini (.daftar), arahkan ke .unreg <SN> untuk menghapus; bila belum terdaftar, arahkan ke .daftar nama.umur. Tidak ada sesi pendaftaran multi-langkah di bot ini.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi membatalkan sesi pendaftaran multi-langkah Rara; target memakai .daftar satu langkah (plugins/xp/register.js) + .unreg — rewrite ini menyesuaikan ke alur target.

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
  name: 'bataldaftar',
  alias: ['bataldaftar', 'bata'],
  category: 'user',
  description: 'Batalkan/hapus data pendaftaran',
  usage: '.bataldaftar'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  let user = null
  try { user = global.db?.data?.users?.[m.sender] || null } catch {}
  if (user && user.registered === true) {
    return m.reply('ℹ️ *Kamu sudah terdaftar!*\n\nNama: ' + (user.name || '-') + '\nUmur: ' + (user.age ?? '-') + ' tahun\n\nUntuk menghapus data pendaftaran, pakai:\n' + p + 'unreg <SN>\nLihat SN kamu: ' + p + 'ceksn\n\n⚠️ Data yang dihapus tidak bisa dikembalikan.')
  }
  return m.reply('❌ Kamu belum terdaftar dan tidak ada sesi pendaftaran aktif.\n\nDaftar dengan:\n' + p + 'daftar nama.umur\nContoh: ' + p + 'daftar Budi.20')
}

handler.command = ['bataldaftar', 'bata']
handler.help = ['bataldaftar']
handler.tags = ['user']
module.exports = handler