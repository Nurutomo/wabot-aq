// Migrated from plugins-foreign/rara-rewrite/rara-otherA-ukt.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-ukt.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-ukt.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/tuitionreminder.js): set deadline UKT/SPP
// + hitung mundur + reminder otomatis H-7/3/1/0. Ditulis ulang dari nol dengan
// penyimpanan in-memory per pengirim (hilang saat restart — dicatat di balasan).
// Reminder otomatis terjadwal TIDAK berjalan (butuh scheduler); .ukt cek
// menampilkan hitung mundur kapan saja.
const COMMANDS = ['pengingatukt', 'ukt', 'uktreminder']

const config = {
  name: 'pengingatukt',
  alias: ['ukt', 'uktreminder', 'pkt', 'uktr'],
  category: 'education',
  description: 'Pengingat pembayaran UKT/SPP — set deadline & hitung mundur',
  usage: 'pengingatukt set <DD/MM/YYYY> [jumlah] | pengingatukt cek | pengingatukt hapus'
}

const store = new Map() // sender -> { deadline, amount, semester, setAt }
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const fmtDate = (ts) => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

function parseDate(str) {
  const today = new Date()
  let d, m, y
  const parts = str.split(/[/-]/)
  if (parts.length === 2) { d = +parts[0]; m = +parts[1]; y = today.getFullYear() }
  else if (parts.length === 3) {
    if (parts[0].length === 4) { y = +parts[0]; m = +parts[1]; d = +parts[2] }
    else { d = +parts[0]; m = +parts[1]; y = +parts[2] }
  }
  if (!d || !m || !y) return null
  const dt = new Date(y, m - 1, d)
  if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return dt
}
function daysUntil(deadline) {
  const now = new Date()
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const b = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate())
  return Math.round((b - a) / 86400000)
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const sender = m.sender || m.chat
  if (sub === 'set' || sub === 'atur') {
    const dateStr = args[1]
    const amount = parseInt(args[2], 10) || 0
    if (!dateStr) {
      await m.reply(`📅 *PENGINGAT UKT*\n\nFormat: ${p}pengingatukt set <DD/MM/YYYY> [jumlah]\n\nContoh:\n${p}pengingatukt set 25/12/2026 5000000\n${p}pengingatukt set 25/12/2026`)
      return
    }
    const deadline = parseDate(dateStr)
    if (!deadline) {
      await m.reply('❌ Format tanggal salah. Gunakan DD/MM/YYYY')
      return
    }
    const record = { deadline: deadline.getTime(), amount, semester: args.slice(3).join(' ') || 'Semester ini', setAt: Date.now() }
    store.set(sender, record)
    const days = daysUntil(deadline)
    const status = days < 0 ? '🔴 SUDAH LEWAT' : days === 0 ? '🟡 HARI INI!' : days <= 7 ? '🟠 SEGERA' : '🟢 AMAN'
    await m.reply(
      `✅ *PENGINGAT UKT DISIMPAN*\n\n` +
      `▪ Deadline: ${fmtDate(record.deadline)}\n` +
      `▪ Jumlah: ${record.amount ? fmtRp(record.amount) : '—'}\n` +
      `▪ Semester: ${record.semester}\n` +
      `▪ Sisa: ${days < 0 ? `${-days} hari lewat` : `${days} hari lagi`} ${status}\n\n` +
      `_Pengingat tersimpan di memori bot (hilang saat restart). Cek hitung mundur: ${p}pengingatukt cek_`
    )
    return
  }
  if (sub === 'cek' || sub === 'check' || sub === 'status' || !sub) {
    const rec = store.get(sender)
    if (!rec) {
      await m.reply(`📅 *PENGINGAT UKT*\n\nBelum ada pengingat.\nSet dulu: ${p}pengingatukt set <DD/MM/YYYY> [jumlah]`)
      return
    }
    const days = daysUntil(new Date(rec.deadline))
    const status = days < 0 ? '🔴 SUDAH LEWAT' : days === 0 ? '🟡 HARI INI!' : days <= 3 ? '🔴 MEPET!' : days <= 7 ? '🟠 SEGERA' : '🟢 AMAN'
    await m.reply(
      `📅 *PENGINGAT UKT*\n\n` +
      `▪ Deadline: ${fmtDate(rec.deadline)}\n` +
      `▪ Jumlah: ${rec.amount ? fmtRp(rec.amount) : '—'}\n` +
      `▪ Semester: ${rec.semester}\n` +
      `▪ Sisa: ${days < 0 ? `${-days} hari lewat` : days === 0 ? 'Hari ini!' : `${days} hari lagi`} ${status}`
    )
    return
  }
  if (sub === 'hapus' || sub === 'delete' || sub === 'clear') {
    if (!store.has(sender)) {
      await m.reply('Tidak ada pengingat yang dihapus.')
      return
    }
    store.delete(sender)
    await m.reply('🗑️ Pengingat UKT dihapus.')
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal. Ketik ${p}pengingatukt untuk bantuan.`)
}

handler.command = [...COMMANDS, "pkt", "uktr"]
handler.help = ['pengingatukt set <DD/MM/YYYY> [jumlah]', 'pengingatukt cek']
handler.tags = ['education']

module.exports = handler