// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/terbilang.js
// Perubahan: helper panel/parseMoney sumber (lib/uitext) di-port inline; kontrak engine
// dipetakan ke kontrak target (m, { args, usedPrefix }).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const line = '──────────────────────'
function panel(title, sections = [], { intro, tip } = {}) {
  const out = [`> ―――《 ❝ ${title} ❞ 》―――`]
  if (intro) out.push(...[].concat(intro).map((l) => `> ${l}`))
  for (const s of sections.filter((x) => x && x.lines && x.lines.length)) {
    out.push('')
    if (s.head) out.push(`> [ ${s.head} ]`)
    for (const l of s.lines) out.push(s.plain ? `> ${l}` : `> ${s.bullet || '➥'} ${l}`)
  }
  if (tip) out.push('', `> ${line}`, `> ${tip}`)
  return out.join('\n')
}
const UNIT_MONEY = { k: 1e3, rb: 1e3, ribu: 1e3, jt: 1e6, juta: 1e6, m: 1e9, miliar: 1e9, t: 1e12, triliun: 1e12 }
function parseMoney(raw) {
  let s = String(raw ?? '').toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '')
  const m = s.match(/^([\d.,]+)(k|rb|ribu|jt|juta|m|miliar|t|triliun)?$/)
  if (!m) return null
  let n = m[1]
  if (/^\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, '')
  else if (/^\d{1,3}(,\d{3})+$/.test(n)) n = n.replace(/,/g, '')
  else n = n.replace(',', '.')
  const v = Number(n) * (UNIT_MONEY[m[2]] || 1)
  return Number.isFinite(v) && v >= 0 ? v : null
}

const S = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan']
const UNIT = ['', 'ribu', 'juta', 'miliar', 'triliun', 'kuadriliun']

function tiga(n) {
  const h = Math.floor(n / 100)
  const r = n % 100
  const out = []
  if (h) out.push(h === 1 ? 'seratus' : `${S[h]} ratus`)
  if (r) {
    if (r < 10) out.push(S[r])
    else if (r === 10) out.push('sepuluh')
    else if (r === 11) out.push('sebelas')
    else if (r < 20) out.push(`${S[r - 10]} belas`)
    else out.push(`${S[Math.floor(r / 10)]} puluh${r % 10 ? ` ${S[r % 10]}` : ''}`)
  }
  return out.join(' ')
}

// bilangan bulat (string digit, maks 18 digit) -> kata
function terbilang(digits) {
  let n = BigInt(digits)
  if (n === 0n) return 'nol'
  const groups = []
  while (n > 0n) {
    groups.push(Number(n % 1000n))
    n /= 1000n
  }
  const out = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i]
    if (!g) continue
    out.push(i === 1 && g === 1 ? 'seribu' : `${tiga(g)}${UNIT[i] ? ` ${UNIT[i]}` : ''}`)
  }
  return out.join(' ')
}

// "1.500.000", "12,5", "2,5jt" -> { int: '1500000', frac: '' | '5' }
function parseInput(raw) {
  const s = String(raw || '').trim().toLowerCase().replace(/^rp\.?\s*/, '')
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^\d+(,\d+)?$/.test(s) || /^\d+\.\d+$/.test(s)) {
    const clean = /^\d{1,3}(\.\d{3})+/.test(s) ? s.replace(/\./g, '') : s
    const [i, f = ''] = clean.replace(',', '.').split('.')
    return { int: i, frac: f }
  }
  const v = parseMoney(s)
  if (v === null) return null
  return { int: String(Math.round(v)), frac: '' }
}

let handler = async (m, { args, usedPrefix }) => {
  const p = parseInput((args || []).join(''))
  if (!p || p.int.length > 18) return m.reply(`Masukkan angka (maks 18 digit).\nContoh: ${usedPrefix}terbilang 1.500.000\nContoh: ${usedPrefix}terbilang 2,5jt\nContoh: ${usedPrefix}terbilang 12,5`)
  const kata = terbilang(p.int) + (p.frac ? ` koma ${[...p.frac].map((d) => S[d]).join(' ')}` : '')
  const rupiah = p.frac ? null : `${kata} rupiah`
  m.reply(panel('TERBILANG', [{ head: '🔢 *HASIL*', lines: [`Angka : ${BigInt(p.int).toLocaleString('id-ID')}${p.frac ? `,${p.frac}` : ''}`, `Terbilang : ${kata}`, rupiah && `Rupiah : ${rupiah}`].filter(Boolean) }]))
}
handler.help = ['terbilang <angka>', 'angkakata <angka>']
handler.tags = ['tools']
handler.command = /^(terbilang|angkakata|terb|ang)$/i

module.exports = handler
module.exports.terbilang = terbilang
