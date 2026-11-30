// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/hitungmundur.js
// Perubahan: kontrak engine xorizn ({ args, prefix, reply }) dipetakan ke kontrak target
// (m, { args, text, usedPrefix, command }); helper lib/dates sumber di-port inline.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
function parseDate(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/)
  if (!m) return null
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(y, mo - 1, d))
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d && y >= 1600 && y <= 2500 ? { d, m: mo, y, t: t.getTime() } : null
}
function todayWib() {
  const n = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
  return { d: n.getDate(), m: n.getMonth() + 1, y: n.getFullYear(), t: Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) }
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
  const t = parseDate((args || []).join(' '))
  if (!t) return m.reply(`Format: ${usedPrefix}hitungmundur <tgl-bln-tahun>\nContoh: ${usedPrefix}hitungmundur 17-08-2027`)
  const now = todayWib()
  const diff = daysBetween(now, t)
  const [a, b] = diff >= 0 ? [now, t] : [t, now]
  const x = ymd(a, b)
  const detail = `${x.y ? `${x.y} tahun ` : ''}${x.m ? `${x.m} bulan ` : ''}${x.d || (!x.y && !x.m) ? `${x.d} hari` : ''}`.trim()
  m.reply(
    [`⏳ *${fmtDate(t)}*`, '', diff === 0 ? '🎉 Hari ini!' : diff > 0 ? `▬ *${diff} hari lagi*` : `▬ *${-diff} hari yang lalu*`, `▬ ${detail}`, diff !== 0 ? `▬ ≈ ${(Math.abs(diff) / 7).toFixed(1)} minggu` : ''].filter(Boolean).join('\n')
  )
}
handler.help = ['hitungmundur <tgl-bln-tahun>', 'countdown <tgl-bln-tahun>', 'berapahari <tgl-bln-tahun>']
handler.tags = ['tools']
handler.command = /^(hitungmundur|countdown|berapahari|hit|cou|bera)$/i

module.exports = handler
