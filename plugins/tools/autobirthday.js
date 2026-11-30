// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autobirthday.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autobirthday.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autobirthday.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autobirthday.js): Catat ulang tahun: add <nama> <DD-MM>, list, del <nomor>; ucapan otomatis di hari-H butuh penjadwal (dicatat di file).
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Ucapan otomatis tidak jalan dari plugin perintah saja — perlu cron/hook; data tersimpan dan bisa dicek manual lewat list.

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
  name: 'autobirthday',
  alias: ['autobirthday', 'tbr'],
  category: 'smart',
  description: 'Catat & lihat daftar ulang tahun',
  usage: '.autobirthday <add|list|del>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const action = (args[0] || 'list').toLowerCase()
  const s = store()
  if (!s.birthdays) s.birthdays = []
  if (action === 'add') {
    const name = args[1]
    const date = args[2]
    if (!name || !/^\d{1,2}-\d{1,2}$/.test(date || '')) return m.reply('❌ Format: ' + p + 'autobirthday add <nama> <DD-MM>\nContoh: ' + p + 'autobirthday add Budi 17-08')
    const [d, mo] = date.split('-').map(Number)
    if (d < 1 || d > 31 || mo < 1 || mo > 12) return m.reply('❌ Tanggal tidak valid.')
    s.birthdays.push({ name, date: String(d).padStart(2, '0') + '-' + String(mo).padStart(2, '0'), by: m.sender, chat: m.chat })
    saveDb()
    return m.reply('🎂 *Ulang tahun dicatat*\n\nNama: ' + name + '\nTanggal: ' + date + '\n\nBot mengucapkan selamat otomatis bila penjadwal aktif; cek manual: ' + p + 'autobirthday list')
  }
  if (action === 'del' || action === 'hapus') {
    const idx = (parseInt(args[1] || '0', 10) || 0) - 1
    const mine = s.birthdays.filter((b) => b.chat === m.chat)
    const target = mine[idx]
    if (!target) return m.reply('❌ Nomor itu tidak ada di daftar chat ini.')
    s.birthdays.splice(s.birthdays.indexOf(target), 1)
    saveDb()
    return m.reply('🗑️ ' + target.name + ' dihapus dari daftar ulang tahun.')
  }
  const mine = s.birthdays.filter((b) => b.chat === m.chat)
  if (!mine.length) return m.reply('🎂 *Daftar Ulang Tahun*\n\nBelum ada yang tercatat.\nTambah: ' + p + 'autobirthday add <nama> <DD-MM>')
  let text = '🎂 *Daftar Ulang Tahun*\n\n'
  mine.forEach((b, i) => { text += (i + 1) + '. 🎂 ' + b.name + ' — ' + b.date + '\n' })
  const now = new Date(Date.now() + 7 * 3600 * 1000)
  const today = String(now.getUTCDate()).padStart(2, '0') + '-' + String(now.getUTCMonth() + 1).padStart(2, '0')
  const todayList = mine.filter((b) => b.date === today)
  if (todayList.length) text += '\n🎉 Hari ini ulang tahun: ' + todayList.map((b) => b.name).join(', ') + '!'
  return m.reply(text)
}

handler.command = ['autobirthday', 'tbr']
handler.help = ['.autobirthday <add|list|del>']
handler.tags = ['smart']
module.exports = handler