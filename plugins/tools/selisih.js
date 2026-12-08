// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/selisih.js
// Perubahan: helper lib/dates sumber di-port inline; kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
function parseDate(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/)
  if (!m) return null
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(y, mo - 1, d))
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d && y >= 1600 && y <= 2500 ? { d, m: mo, y, t: t.getTime() } : null
}
const fmtDate = ({ d, m, y }) => `${d} ${MONTHS[m - 1]} ${y}`
const daysBetween = (a, b) => Math.round((b.t - a.t) / 86400000)
function ymd(a, b) {
  let y = b.y - a.y
  let m = b.m - a.m
  let d = b.d - a.d
  if (d < 0) { m--; d += new Date(Date.UTC(b.y, b.m - 1, 0)).getUTCDate() }
  if (m < 0) { y--; m += 12 }
  return { y, m, d }
}

let handler = async (m, { args, usedPrefix }) => {
  const a = parseDate((args || [])[0])
  const b = parseDate((args || [])[1])
  if (!a || !b) return m.reply(`Format: ${usedPrefix}selisih <tgl-bln-tahun> <tgl-bln-tahun>\nContoh: ${usedPrefix}selisih 01-01-2020 17-08-2026`)
  const [from, to] = a.t <= b.t ? [a, b] : [b, a]
  const x = ymd(from, to)
  const total = daysBetween(from, to)
  m.reply(
    [`📆 *SELISIH TANGGAL*`, '', `${fmtDate(from)}  →  ${fmtDate(to)}`, '', `▬ *${x.y} tahun ${x.m} bulan ${x.d} hari*`, `▬ Total: ${total.toLocaleString('id-ID')} hari (${(total / 7).toFixed(1)} minggu)`].join('\n')
  )
}
handler.help = ['selisih <tgl1> <tgl2>', 'seliisihtanggal <tgl1> <tgl2>', 'datediff <tgl1> <tgl2>']
handler.tags = ['tools']
handler.command = /^(selisih|seliisihtanggal|datediff|seli|sls|dat)$/i

module.exports = handler
