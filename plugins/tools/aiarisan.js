// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aiarisan.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aiarisan.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aiarisan.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aiarisan.js): Arisan digital grup: buat <iuran> [slot] (admin/owner), join, undang @user, undur, draw/acak (undi pemenang ronde, tutup bila slot penuh), info, hapus.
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
  name: 'aiarisan',
  alias: ['aiarisan', 'rsn'],
  category: 'smart',
  description: 'Arisan digital otomatis di grup',
  usage: '.aiarisan <buat|join|draw|info>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'info').toLowerCase()
  const s = store()
  if (!s.aiarisan) s.aiarisan = {}
  const gid = m.chat
  const get = () => s.aiarisan[gid] || null
  const help = '🎲 *Arisan*\n\n' + p + 'aiarisan buat <iuran> [slot] — buat arisan (admin)\n' + p + 'aiarisan join — ikut arisan\n' + p + 'aiarisan undang @user\n' + p + 'aiarisan undur — keluar\n' + p + 'aiarisan draw — undi pemenang (admin)\n' + p + 'aiarisan info — lihat status\n' + p + 'aiarisan hapus — hapus arisan (admin)'
  if (sub === 'buat' || sub === 'create') {
    if (!ctx.isAdmin && !ctx.isOwner) return m.reply('❌ Khusus admin grup atau owner.')
    if (get()) return m.reply('❌ Arisan sudah ada di grup ini. Hapus dulu: ' + p + 'aiarisan hapus')
    const iuran = parseInt(args[1] || '0', 10)
    if (!iuran || iuran < 1000) return m.reply('❌ Format: ' + p + 'aiarisan buat <iuran>\nContoh: ' + p + 'aiarisan buat 50000')
    const slots = parseInt(args[2] || '10', 10) || 10
    s.aiarisan[gid] = { iuran, slots, peserta: [], winners: [], ronde: 0, createdBy: m.sender, createdAt: Date.now(), status: 'open' }
    saveDb()
    return m.reply('🎲 *Arisan Dibuat*\n\nIuran: ' + fmtRp(iuran) + '\nSlot: ' + slots + ' orang\nStatus: Terbuka\n\nIkut: ' + p + 'aiarisan join')
  }
  if (sub === 'join' || sub === 'ikut') {
    const a = get()
    if (!a) return m.reply('❌ Belum ada arisan. Buat dulu: ' + p + 'aiarisan buat <iuran>')
    if (a.status !== 'open') return m.reply('❌ Arisan sudah ditutup.')
    if (a.peserta.includes(m.sender)) return m.reply('❌ Kamu sudah ikut arisan ini.')
    if (a.peserta.length >= a.slots) return m.reply('❌ Slot sudah penuh (' + a.slots + ' orang).')
    a.peserta.push(m.sender)
    saveDb()
    return m.reply('✅ Kamu ikut arisan!\nPeserta: ' + a.peserta.length + '/' + a.slots + ' • Iuran: ' + fmtRp(a.iuran))
  }
  if (sub === 'undang' || sub === 'invite') {
    const a = get()
    if (!a) return m.reply('❌ Belum ada arisan.')
    const target = Array.isArray(m.mentionedJid) ? m.mentionedJid[0] : null
    if (!target) return m.reply('❌ Tag member yang diundang: ' + p + 'aiarisan undang @user')
    return m.reply('📩 @' + target.split('@')[0] + ' diundang ikut arisan!\nIuran: ' + fmtRp(a.iuran) + ' • Ketik ' + p + 'aiarisan join')
  }
  if (sub === 'undur' || sub === 'keluar') {
    const a = get()
    if (!a) return m.reply('❌ Belum ada arisan.')
    const i = a.peserta.indexOf(m.sender)
    if (i === -1) return m.reply('❌ Kamu tidak ikut arisan ini.')
    a.peserta.splice(i, 1)
    saveDb()
    return m.reply('👋 Kamu keluar dari arisan. Peserta tersisa: ' + a.peserta.length)
  }
  if (sub === 'draw' || sub === 'acak' || sub === 'undi') {
    if (!ctx.isAdmin && !ctx.isOwner) return m.reply('❌ Khusus admin grup atau owner.')
    const a = get()
    if (!a) return m.reply('❌ Belum ada arisan.')
    const sisa = a.peserta.filter((x) => !a.winners.includes(x))
    if (!sisa.length) return m.reply('❌ Semua peserta sudah pernah menang.')
    const win = sisa[Math.floor(Math.random() * sisa.length)]
    a.winners.push(win)
    a.ronde++
    if (a.winners.length >= a.peserta.length) a.status = 'closed'
    saveDb()
    return m.reply('🎉 *Undian Arisan — Ronde ' + a.ronde + '*\n\nPemenang: @' + win.split('@')[0] + '\nHadiah: ' + fmtRp(a.iuran * a.peserta.length) + '\nStatus: ' + (a.status === 'closed' ? 'Selesai (semua sudah menang)' : 'Berjalan'))
  }
  if (sub === 'hapus' || sub === 'delete') {
    if (!ctx.isAdmin && !ctx.isOwner) return m.reply('❌ Khusus admin grup atau owner.')
    delete s.aiarisan[gid]
    saveDb()
    return m.reply('🗑️ Arisan grup ini dihapus.')
  }
  if (sub === 'info' || sub === 'cek' || !sub) {
    const a = get()
    if (!a) return m.reply('🎲 Belum ada arisan di grup ini.\n\n' + help)
    let t = '🎲 *Arisan Grup*\n\nIuran: ' + fmtRp(a.iuran) + ' • Slot: ' + a.peserta.length + '/' + a.slots + '\nStatus: ' + a.status + ' • Ronde: ' + a.ronde + '\n\nPeserta:\n'
    t += a.peserta.length ? a.peserta.map((x, i) => (i + 1) + '. @' + x.split('@')[0] + (a.winners.includes(x) ? ' 🏆' : '')).join('\n') : '(belum ada)'
    if (a.winners.length) t += '\n\nPemenang: ' + a.winners.map((x) => '@' + x.split('@')[0]).join(', ')
    return m.reply(t)
  }
  return m.reply(help)
}

handler.command = ['aiarisan', 'rsn']
handler.help = ['.aiarisan <buat|join|draw|info>']
handler.tags = ['smart']
module.exports = handler