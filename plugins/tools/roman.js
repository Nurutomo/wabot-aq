// Diadaptasi dari xorizn-bot src/plugins/tools/roman.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; panel() sumber di-inline (target tidak punya lib/uitext).
// Logika Romawi + validasi bolak-balik dipertahankan verbatim.
// Command dipertahankan: roman, romawi.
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

const ROMAN = [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]
const toRoman = (n) => ROMAN.reduce((s, [r, v]) => { while (n >= v) { s += r; n -= v } return s }, '')
function fromRoman(s) {
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const v = map[s[i]]
    n += v < (map[s[i + 1]] || 0) ? -v : v
  }
  return toRoman(n) === s ? n : null
}

let handler = async (m, { args, usedPrefix }) => {
  const a = (args[0] || '').trim()
  if (/^\d+$/.test(a)) {
    const n = Number(a)
    if (n < 1 || n > 3999) return m.reply('Angka Romawi baku hanya untuk 1 sampai 3999.')
    return m.reply(panel('ANGKA ROMAWI', [{ head: '🏛️ *HASIL*', lines: [`${n} = ${toRoman(n)}`] }]))
  }
  if (/^[ivxlcdm]+$/i.test(a)) {
    const n = fromRoman(a.toUpperCase())
    if (n === null) return m.reply(`"${a.toUpperCase()}" bukan angka Romawi yang valid.`)
    return m.reply(panel('ANGKA ROMAWI', [{ head: '🏛️ *HASIL*', lines: [`${a.toUpperCase()} = ${n}`] }]))
  }
  await m.reply(`Contoh: ${usedPrefix}roman 2026  atau  ${usedPrefix}roman MMXXVI`)
}
handler.help = ['roman <angka | romawi>']
handler.tags = ['tools']
handler.command = /^(roman|romawi)$/i

module.exports = handler
module.exports.toRoman = toRoman
module.exports.fromRoman = fromRoman
