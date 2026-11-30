// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-msgschedule.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-msgschedule.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-msgschedule.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/messageschedule.js): pesan terjadwal waktu
// absolut — besok 07:00, 25-12 08:00, sampai 1 tahun. Implementasi ini ditulis
// dari nol: parser waktu absolut + setTimeout in-memory + list/del/status.
// Jadwal hilang kalau bot restart (in-memory, sama seperti timer bot lain).
const jobs = []
let seq = 0
const config = {
  name: 'pesanjadwal',
  alias: ['jadwalpesan', 'pesanterjadwal', 'psnj', 'jan', 'psnt'],
  category: 'tools',
  description: 'Pesan terjadwal waktu absolut (besok 07:00, 25-12 08:00, +Nd detik)',
  usage: '.pesanjadwal <waktu> | <pesan> | .pesanjadwal list | .pesanjadwal del <no> | .pesanjadwal status'
}

function parseTime(spec) {
  const now = new Date()
  const s = String(spec || '').trim().toLowerCase()
  let m = s.match(/^\+(\d+)d$/)
  if (m) return new Date(now.getTime() + parseInt(m[1], 10) * 1000)
  m = s.match(/^(besok)\s+(\d{1,2}):(\d{2})$/)
  if (m) { const d = new Date(now); d.setDate(d.getDate() + 1); d.setHours(+m[2], +m[3], 0, 0); return d }
  m = s.match(/^(\d{1,2})-(\d{1,2})(?:-(\d{4}))?\s+(\d{1,2}):(\d{2})$/)
  if (m) {
    const year = m[3] ? +m[3] : now.getFullYear()
    const d = new Date(year, +m[2] - 1, +m[1], +m[4], +m[5], 0, 0)
    if (d < now && !m[3]) d.setFullYear(year + 1)
    return d
  }
  m = s.match(/^(\d{1,2}):(\d{2})$/)
  if (m) {
    const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0)
    if (d <= now) d.setDate(d.getDate() + 1)
    return d
  }
  m = s.match(/^(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des)\s+(\d{1,2}):(\d{2})$/)
  if (m) {
    const months = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, jun: 5, jul: 6, agu: 7, sep: 8, okt: 9, nov: 10, des: 11 }
    const d = new Date(now.getFullYear(), months[m[2]], +m[1], +m[3], +m[4], 0, 0)
    if (d < now) d.setFullYear(d.getFullYear() + 1)
    return d
  }
  return null
}
const fmtDate = (d) => d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    const sub = (arg.split(/\s+/)[0] || '').toLowerCase()
    if (sub === 'list' || sub === 'status') {
      if (!jobs.length) { await m.reply('Belum ada pesan terjadwal.'); return }
      await m.reply('Pesan terjadwal:\n' + jobs.map((j, i) => `${i + 1}. [${fmtDate(j.when)}] ${j.msg.slice(0, 80)}`).join('\n'))
      return
    }
    if (sub === 'del' || sub === 'hapus') {
      const n = parseInt(arg.split(/\s+/)[1], 10)
      if (!n || n < 1 || n > jobs.length) { await m.reply('Contoh: .pesanjadwal del <no>\nLihat nomornya di .pesanjadwal list'); return }
      const gone = jobs.splice(n - 1, 1)[0]
      clearTimeout(gone.timer)
      await m.reply(`Jadwal dihapus: [${fmtDate(gone.when)}] ${gone.msg.slice(0, 80)}`)
      return
    }
    const bar = arg.indexOf('|')
    if (bar < 0) {
      await m.reply('Contoh: .pesanjadwal <waktu> | <pesan>\nWaktu: besok 07:00 · 25-12 08:00 · 25-12-2026 08:00 · 07:00 (besok pagi) · +60d (60 detik lagi)\nList: .pesanjadwal list · Hapus: .pesanjadwal del <no>')
      return
    }
    const when = parseTime(arg.slice(0, bar))
    const msg = arg.slice(bar + 1).trim()
    if (!when || Number.isNaN(when)) { await m.reply('Format waktu tidak dikenali. Contoh: besok 07:00 · 25-12 08:00 · 07:00'); return }
    if (!msg) { await m.reply('Pesan tidak boleh kosong.'); return }
    const delay = when - Date.now()
    if (delay < 1000) { await m.reply('Waktu sudah lewat / terlalu dekat (minimal 1 detik dari sekarang).'); return }
    if (delay > 366 * 86400 * 1000) { await m.reply('Maksimal 1 tahun ke depan.'); return }
    const job = { id: ++seq, when, msg, chat: m.chat, sender: m.sender }
    job.timer = setTimeout(async () => {
      const i = jobs.indexOf(job)
      if (i >= 0) jobs.splice(i, 1)
      try { await sock.sendMessage(job.chat, { text: `⏰ Pesan terjadwal:\n${job.msg}` }) } catch {}
    }, delay)
    job.timer.unref?.()
    jobs.push(job)
    await m.reply(`Dijadwalkan: [${fmtDate(when)}]\nPesan: ${msg.slice(0, 200)}\n(Jadwal hilang kalau bot restart.)`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['pesanjadwal <waktu> | <pesan>', 'pesanjadwal list', 'pesanjadwal del <no>']
handler.tags = ['tools']

module.exports = handler