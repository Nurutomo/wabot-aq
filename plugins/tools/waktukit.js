// Diadaptasi dari xorizn-bot src/plugins/tools/waktukit.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; panel() sumber di-inline (target tidak punya lib/uitext).
// Logika kalender/tambah tanggal/pekan/konversi zona dipertahankan verbatim.
// CATATAN: sumber juga menangani command 'kalender', tapi 'kalender' TIDAK ada di daftar command sumber —
// jadi tidak dipasang (hanya tambahhari, konversiwaktu, zonawaktu, pekan).
// Command dipertahankan: tambahhari, konversiwaktu, zonawaktu, pekan.
const _line = '──────────────────────'
function panel(title, sections = [], { intro, tip } = {}) {
  const out = [`> ―――《 ❝ ${title} ❞ 》―――`]
  if (intro) out.push(...[].concat(intro).map((l) => `> ${l}`))
  for (const s of sections.filter((x) => x && x.lines && x.lines.length)) {
    out.push('')
    if (s.head) out.push(`> [ ${s.head} ]`)
    for (const l of s.lines) out.push(s.plain ? `> ${l}` : `> ${s.bullet || '➥'} ${l}`)
  }
  if (tip) out.push('', `> ${_line}`, `> ${tip}`)
  return out.join('\n')
}

const TZ = 'Asia/Jakarta'
const DAY = 86400000
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const gregFmt = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtDate = (d) => gregFmt.format(d)
function todayWib() {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
function parseDate(raw) {
  const s = String(raw || '').trim().toLowerCase()
  if (!s || s === 'hariini' || s === 'sekarang') return todayWib()
  if (s === 'besok') return new Date(todayWib().getTime() + DAY)
  if (s === 'kemarin') return new Date(todayWib().getTime() - DAY)
  let y, m, d
  let x = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (x) [d, m, y] = [x[1], x[2], x[3]].map(Number)
  else if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = [x[1], x[2], x[3]].map(Number)
  else return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null
}
const ZONES = {
  wib: ['WIB', 'Asia/Jakarta'], wita: ['WITA', 'Asia/Makassar'], wit: ['WIT', 'Asia/Jayapura'], utc: ['UTC', 'UTC'], gmt: ['UTC', 'UTC'],
  jst: ['Tokyo', 'Asia/Tokyo'], tokyo: ['Tokyo', 'Asia/Tokyo'], kst: ['Seoul', 'Asia/Seoul'], seoul: ['Seoul', 'Asia/Seoul'],
  sgt: ['Singapura', 'Asia/Singapore'], singapura: ['Singapura', 'Asia/Singapore'], kl: ['Kuala Lumpur', 'Asia/Kuala_Lumpur'],
  india: ['India', 'Asia/Kolkata'], dubai: ['Dubai', 'Asia/Dubai'], mekkah: ['Mekkah', 'Asia/Riyadh'], riyadh: ['Mekkah', 'Asia/Riyadh'],
  london: ['London', 'Europe/London'], paris: ['Paris', 'Europe/Paris'], cet: ['Paris', 'Europe/Paris'], istanbul: ['Istanbul', 'Europe/Istanbul'],
  newyork: ['New York', 'America/New_York'], est: ['New York', 'America/New_York'], la: ['Los Angeles', 'America/Los_Angeles'], pst: ['Los Angeles', 'America/Los_Angeles'],
  sydney: ['Sydney', 'Australia/Sydney'], aest: ['Sydney', 'Australia/Sydney']
}
const DEFAULT_TARGETS = ['wib', 'wita', 'wit', 'utc', 'tokyo', 'london', 'newyork']
function offsetMin(tz, date) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(date)
  const v = (t) => Number(p.find((x) => x.type === t).value)
  return (Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) - Math.floor(date.getTime() / 1000) * 1000) / 60000
}
function wallToInstant(tz, y, m, d, h, mi) {
  let t = Date.UTC(y, m - 1, d, h, mi)
  for (let i = 0; i < 3; i++) t = Date.UTC(y, m - 1, d, h, mi) - offsetMin(tz, new Date(t)) * 60000
  return new Date(t)
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return { week: Math.ceil(((t - y0) / DAY + 1) / 7), year: t.getUTCFullYear() }
}
function addMonths(d, n) {
  const day = d.getUTCDate()
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate()
  r.setUTCDate(Math.min(day, last))
  return r
}

let handler = async (m, { command, args, usedPrefix }) => {
  const _ALIASMAP = { 'tmb': 'tambahhari', 'kon': 'konversiwaktu', 'zon': 'zonawaktu' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  if (command === 'tambahhari') {
    const d0 = parseDate(args[0])
    const mm = String(args[1] || '').match(/^([+-]?)(\d{1,5})$/)
    const unit = (args[2] || 'hari').toLowerCase()
    const U = { hari: 1, minggu: 7, pekan: 7, bulan: 'm', tahun: 'y' }
    if (!d0 || !mm || !(unit in U)) return m.reply(`Format: ${usedPrefix}tambahhari <tanggal|hariini> <+/-jumlah> [hari|minggu|bulan|tahun]\nContoh: ${usedPrefix}tambahhari hariini +100\nContoh: ${usedPrefix}tambahhari 31-01-2026 +1 bulan\nContoh: ${usedPrefix}tambahhari 17-08-2026 -2 tahun`)
    const n = Number(mm[2]) * (mm[1] === '-' ? -1 : 1)
    const r = U[unit] === 'm' ? addMonths(d0, n) : U[unit] === 'y' ? addMonths(d0, n * 12) : new Date(d0.getTime() + n * U[unit] * DAY)
    if (Math.abs(r.getUTCFullYear() - 2026) > 9000) return m.reply('Hasilnya terlalu jauh.')
    const diff = Math.round((r - d0) / DAY)
    return m.reply(panel('TAMBAH TANGGAL', [{ head: '🗓️ *HASIL*', lines: [`Awal : ${fmtDate(d0)}`, `Ditambah : ${n >= 0 ? '+' : ''}${n} ${unit}`, `*Hasil : ${fmtDate(r)}*`, `Selisih : ${diff >= 0 ? '+' : ''}${diff.toLocaleString('id-ID')} hari`] }]))
  }
  if (command === 'pekan') {
    const d = parseDate(args[0])
    if (!d) return m.reply(`Format: ${usedPrefix}pekan [dd-mm-yyyy]`)
    const y0 = Date.UTC(d.getUTCFullYear(), 0, 1)
    const doy = Math.round((d - y0) / DAY) + 1
    const len = (Date.UTC(d.getUTCFullYear() + 1, 0, 1) - y0) / DAY
    const w = isoWeek(d)
    return m.reply(panel('NOMOR PEKAN', [{ head: '🗓️ *HASIL*', lines: [`Tanggal : ${fmtDate(d)}`, `Pekan ke : *${w.week}* (ISO, tahun ${w.year})`, `Hari ke : ${doy} dari ${len}`, `Sisa hari tahun ini : ${len - doy}`, `Kuartal : Q${Math.floor(d.getUTCMonth() / 3) + 1}`] }]))
  }
  // konversiwaktu / zonawaktu
  const tm = String(args[0] || '').match(/^(\d{1,2})[:.](\d{2})$/)
  const from = ZONES[(args[1] || '').toLowerCase()]
  if (!tm || Number(tm[1]) > 23 || Number(tm[2]) > 59 || !from) {
    return m.reply(panel('KONVERSI ZONA WAKTU', [
      { head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}konversiwaktu 14:00 wib  → ke zona populer`, `${usedPrefix}konversiwaktu 20:30 london wib wita  → ke zona pilihan`] },
      { head: '🌏 *ZONA TERSEDIA*', lines: ['wib, wita, wit, utc, tokyo, seoul, singapura, kl, india, dubai, mekkah, london, paris, istanbul, newyork, la, sydney'], plain: true }
    ], { tip: '💡 Memakai tanggal hari ini, jadi aturan jam musim panas (DST) ikut dihitung.' }))
  }
  const targets = args.slice(2).map((x) => x.toLowerCase())
  if (targets.some((x) => !ZONES[x])) return m.reply(`Zona tidak dikenal: ${targets.filter((x) => !ZONES[x]).join(', ')}\nKetik ${usedPrefix}konversiwaktu untuk daftar zona.`)
  const list = targets.length ? targets : DEFAULT_TARGETS.filter((x) => ZONES[x][1] !== from[1])
  const t = todayWib()
  const instant = wallToInstant(from[1], t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), Number(tm[1]), Number(tm[2]))
  const hhmm = (tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(instant)
  const dayNo = (tz) => Number(new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(instant).slice(8, 10))
  const base = dayNo(from[1])
  const lines = list.map((k) => {
    const [label, tz] = ZONES[k]
    const dd = dayNo(tz) - base
    const note = dd === 0 ? '' : (dd === 1 || dd < -20) ? ' (+1 hari)' : ' (−1 hari)'
    return `${label} : *${hhmm(tz)}*${note}`
  })
  await m.reply(panel('KONVERSI ZONA WAKTU', [{ head: `🕒 *${tm[1].padStart(2, '0')}:${tm[2]} ${from[0]} =*`, lines }], { tip: '💡 Memakai tanggal hari ini (DST ikut dihitung).' }))
}
handler.help = ['tambahhari <tanggal> <+/-n> [satuan]', 'konversiwaktu <jam> <zona>']
handler.tags = ['tools']
handler.command = /^(tambahhari|konversiwaktu|zonawaktu|pekan|tmb|kon|zon)$/i

module.exports = handler
module.exports.addMonths = addMonths
module.exports.isoWeek = isoWeek
module.exports.wallToInstant = wallToInstant
