// Migrated from plugins-foreign/rara-rewrite/rara-otherA-botdoctor.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-botdoctor.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-botdoctor.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/bot/botdoctor.js): diagnosa kesehatan bot format
// dokter (gejala → dugaan akar → saran) dari sampel 24 jam (RAM/ping/CPU/error/
// restart). Bot ini tidak punya sampel 24 jam Rara, jadi diagnosa ditulis dari
// nol memakai metrik proses saat ini (memory, load CPU, uptime) + riwayat diagnosa
// dalam memori. Laporan otomatis tiap malam TIDAK diimplementasikan (butuh
// scheduler); toggle hanya menyimpan preferensi.
const os = require('node:os')

const COMMANDS = ['botdoctor', 'botdokter', 'diagnosabot', 'dokterbot']
const JAM_RE = /^([01]?\d|2[0-3]):[0-5]\d$/

const config = {
  name: 'botdoctor',
  alias: ['botdokter', 'diagnosabot', 'dokterbot', 'botd', 'bt', 'dia', 'dokt'],
  category: 'bot',
  description: 'Dokter bot — diagnosa RAM/CPU/uptime format gejala → dugaan → saran',
  usage: 'botdoctor | botdoctor on [HH:mm] | botdoctor off | botdoctor status | botdoctor riwayat',
  isOwner: true
}

const state = { sched: { on: false, jam: '23:00' }, reports: [] }
const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }
const fmtMB = (b) => (b / 1048576).toFixed(0) + ' MB'
const fmtTgl = (ts) => new Date(ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function diagnose() {
  const mem = process.memoryUsage()
  const heapPct = mem.heapTotal ? (mem.heapUsed / mem.heapTotal) * 100 : 0
  const load = os.loadavg()
  const uptimeH = process.uptime() / 3600
  const totalMem = os.totalmem()
  const freeMem = os.freemem()
  const sysPct = totalMem ? ((totalMem - freeMem) / totalMem) * 100 : 0
  const gejala = []
  const dugaan = []
  const saran = []
  if (heapPct > 85) {
    gejala.push('Heap hampir penuh (' + heapPct.toFixed(0) + '%)')
    dugaan.push('Kemungkinan kebocoran memori / cache menumpuk')
    saran.push('Restart bot saat sepi, lalu pantau heap sejam berikutnya')
  } else if (heapPct > 70) {
    gejala.push('Heap mulai penuh (' + heapPct.toFixed(0) + '%)')
    dugaan.push('Pemakaian naik tapi masih dalam batas')
    saran.push('Jalankan .index optimize, pantau lagi besok')
  } else {
    gejala.push('Heap normal (' + heapPct.toFixed(0) + '%)')
  }
  if (load[0] > 2) {
    gejala.push('Beban CPU tinggi (' + load[0].toFixed(2) + ' / 1 mnt)')
    dugaan.push('Ada proses berat / banyak pesan bersamaan')
    saran.push('Cek plugin yang baru dipasang; kurangi polling')
  }
  if (sysPct > 90) {
    gejala.push('RAM sistem hampir habis (' + sysPct.toFixed(0) + '%)')
    dugaan.push('Sistem kehabisan memori, bot bisa OOM')
    saran.push('Matikan layanan lain di VPS / tambah RAM')
  }
  if (uptimeH > 72) {
    gejala.push('Uptime sudah ' + uptimeH.toFixed(0) + ' jam tanpa restart')
    dugaan.push('Proses lama rentan akumulasi leak')
    saran.push('Jadwalkan restart berkala (mis. mingguan)')
  }
  const sehat = gejala.length <= 1 && heapPct <= 70 && load[0] <= 2
  const verdict = sehat ? 'SEHAT' : heapPct > 85 || sysPct > 90 ? 'KRITIS' : 'PERLU PERHATIAN'
  return {
    verdict, gejala, dugaan, saran,
    card: [
      `🩺 *DIAGNOSA BOT — ${verdict}*`, '━━━━━━━━━━━━━━',
      `▪ RAM proses (RSS): ${fmtMB(mem.rss)} · Heap: ${fmtMB(mem.heapUsed)} / ${fmtMB(mem.heapTotal)} (${heapPct.toFixed(0)}%)`,
      `▪ RAM sistem: ${fmtMB(totalMem - freeMem)} / ${fmtMB(totalMem)} (${sysPct.toFixed(0)}%)`,
      `▪ Beban CPU: ${load.map((x) => x.toFixed(2)).join(' / ')} (1/5/15 mnt)`,
      `▪ Uptime: ${(uptimeH).toFixed(1)} jam`,
      '', '🔍 *Gejala:*', ...gejala.map((g) => '▪ ' + g),
      ...(dugaan.length ? ['', '💭 *Dugaan akar:*', ...dugaan.map((d) => '▪ ' + d)] : []),
      ...(saran.length ? ['', '💡 *Saran tindakan:*', ...saran.map((s) => '▪ ' + s)] : []),
      '', '_Diagnosa dari metrik proses saat ini (bukan sampel 24 jam)._'
    ].join('\n')
  }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  if (!sub || sub === 'tes' || sub === 'now') {
    await react(m, '⚡')
    const d = diagnose()
    state.reports.push({ t: Date.now(), verdict: d.verdict })
    if (state.reports.length > 14) state.reports = state.reports.slice(-14)
    await m.reply(d.card)
    if (!sub) {
      await m.reply(
        `💡 *Tentang diagnosa ini*\n` +
        `Kartu di atas hasil analisis metrik proses saat ini (RAM, CPU, uptime).\n` +
        `Laporan otomatis tiap malam belum tersedia di plugin ini (butuh scheduler).\n` +
        `${p}botdoctor status — jadwal & diagnosa terakhir\n${p}botdoctor riwayat — diagnosa sebelumnya`
      )
    }
    return
  }
  if (sub === 'on') {
    const jam = args[1] || state.sched.jam || '23:00'
    if (!JAM_RE.test(jam)) {
      await m.reply('❌ Format jam tidak valid. Contoh yang benar: .botdoctor on 23:00')
      return
    }
    state.sched.on = true
    state.sched.jam = jam.padStart(5, '0')
    await m.reply(`✅ *LAPORAN OTOMATIS: AKTIF (preferensi tersimpan)*\n\n*Jadwal: tiap hari jam ${state.sched.jam} WIB ke DM owner*\n⚠️ Pengiriman terjadwal belum berjalan di plugin ini — diagnosa manual tetap bisa kapan saja: *${p}botdoctor*`)
    return
  }
  if (sub === 'off') {
    state.sched.on = false
    await m.reply(`❌ *LAPORAN OTOMATIS: MATI*\n\n*Diagnosa manual tetap bisa kapan saja* — ketik *${p}botdoctor*`)
    return
  }
  if (sub === 'status' || sub === 'jam') {
    const last = state.reports.length ? state.reports[state.reports.length - 1] : null
    await m.reply(
      `🩺 *STATUS BOTDOCTOR*\n\n` +
      `▪ Laporan otomatis: ${state.sched.on ? '✅ AKTIF (preferensi)' : '❌ MATI'}\n` +
      `▪ Jadwal: ${state.sched.jam} WIB\n` +
      `▪ Diagnosa terakhir: ${last ? `${last.verdict} — ${fmtTgl(last.t)}` : 'belum ada'}\n` +
      `▪ Total diagnosa tersimpan: ${state.reports.length}`
    )
    return
  }
  if (sub === 'riwayat') {
    if (!state.reports.length) {
      await m.reply('Belum ada riwayat diagnosa. Jalankan .botdoctor dulu.')
      return
    }
    const lines = ['🩺 *RIWAYAT DIAGNOSA* (maks 14)', '']
    state.reports.forEach((r, i) => lines.push(`${i + 1}. ${fmtTgl(r.t)} — ${r.verdict}`))
    await m.reply(lines.join('\n'))
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal. Ketik ${p}botdoctor untuk diagnosa, atau ${p}botdoctor status.`)
}

handler.command = [...COMMANDS, "botd", "bt", "dia", "dokt"]
handler.help = ['botdoctor', 'botdoctor status']
handler.tags = ['bot']

module.exports = handler