// Migrated from plugins-foreign/rara-rewrite/rara-otherB-anniversary.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-anniversary.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-anniversary.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/couple/anniversary.js): Tracker hari jadian: set <DD/MM/YYYY>, cek (lama bersama + hitung mundur ke anniversary berikut + milestone), list/top di grup, delete.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// 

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
  name: 'anniversary',
  alias: ['anniversary', 'anni'],
  category: 'couple',
  description: 'Tracker hari jadian & countdown',
  usage: '.anniversary <set|cek|list|delete>'
}

function parseIDDate(str) {
  const m = String(str || '').match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (!m) return null
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]))
  if (d.getUTCFullYear() !== +m[3] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[1]) return null
  return d.getTime()
}
function fmtDateID(ts) {
  const d = new Date(ts)
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear()
}
function milestone(days) {
  if (days >= 3650) return '💎 Dekade cinta'
  if (days >= 1825) return '💍 5 tahun lebih'
  if (days >= 1095) return '🏆 3 tahun lebih'
  if (days >= 730) return '🌹 2 tahun lebih'
  if (days >= 365) return '💝 1 tahun lebih'
  if (days >= 180) return '💖 6 bulan lebih'
  if (days >= 90) return '💕 3 bulan lebih'
  if (days >= 30) return '💗 1 bulan lebih'
  if (days >= 7) return '💘 1 minggu lebih'
  return '🌱 Baru dimulai'
}
function showOne(target, sender) {
  const now = Date.now()
  const days = Math.max(0, Math.floor((now - target.ts) / 86400000))
  const anniv = new Date(target.ts)
  anniv.setUTCFullYear(new Date().getUTCFullYear())
  if (anniv.getTime() < now - 86400000) anniv.setUTCFullYear(new Date().getUTCFullYear() + 1)
  const left = Math.max(0, Math.ceil((anniv.getTime() - now) / 86400000))
  return '💑 *Anniversary*\n\nJadian: ' + fmtDateID(target.ts) + '\nBersama: ' + days + ' hari\n' + milestone(days)
    + '\nAnniversary berikut: ' + fmtDateID(anniv.getTime()) + ' (' + (left === 0 ? 'hari ini! 🎉' : left + ' hari lagi') + ')'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'cek').toLowerCase()
  const s = store()
  if (!s.anniversary) s.anniversary = {}
  const gid = m.chat
  if (sub === 'set' || sub === 'atur' || sub === 'tetapkan') {
    const ts = parseIDDate(args[1])
    if (!ts || ts > Date.now()) return m.reply('❌ Format: ' + p + 'anniversary set <DD/MM/YYYY>\nContoh: ' + p + 'anniversary set 14/02/2024')
    s.anniversary[gid + '|' + m.sender] = { ts, by: m.sender }
    saveDb()
    return m.reply('💑 Tanggal jadian disimpan: ' + fmtDateID(ts) + '\n\nCek: ' + p + 'anniversary')
  }
  if (sub === 'delete' || sub === 'hapus') {
    delete s.anniversary[gid + '|' + m.sender]
    saveDb()
    return m.reply('🗑️ Data anniversary kamu dihapus.')
  }
  if (sub === 'list' || sub === 'top' || sub === 'papan') {
    const rows = Object.entries(s.anniversary)
      .filter(([k]) => k.startsWith(gid + '|'))
      .map(([, v]) => v)
      .sort((a, b) => a.ts - b.ts)
    if (!rows.length) return m.reply('💑 Belum ada yang mencatat tanggal jadian di grup ini.\nSet: ' + p + 'anniversary set <DD/MM/YYYY>')
    let text = '💑 *Top Anniversary Grup*\n\n'
    rows.slice(0, 10).forEach((v, i) => {
      const days = Math.max(0, Math.floor((Date.now() - v.ts) / 86400000))
      text += (i + 1) + '. @' + String(v.by).split('@')[0] + ' — ' + days + ' hari (' + fmtDateID(v.ts) + ')\n'
    })
    return m.reply(text)
  }
  let target = s.anniversary[gid + '|' + m.sender]
  const mentioned = Array.isArray(m.mentionedJid) ? m.mentionedJid[0] : null
  if (mentioned) target = s.anniversary[gid + '|' + mentioned]
  if (!target) return m.reply('💑 *Anniversary*\n\nBelum ada tanggal jadian tercatat.\nSet: ' + p + 'anniversary set <DD/MM/YYYY>\nContoh: ' + p + 'anniversary set 14/02/2024')
  return m.reply(showOne(target))
}

handler.command = ['anniversary', 'anni']
handler.help = ['.anniversary <set|cek|list|delete>']
handler.tags = ['couple']
module.exports = handler