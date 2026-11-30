// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/ipk.js
// Perubahan: helper panel/num/parseNum sumber (lib/uitext) di-port inline; kontrak engine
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
const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })
const parseNum = (raw) => {
  const v = Number(String(raw ?? '').replace(',', '.'))
  return Number.isFinite(v) ? v : null
}

// Skala 4.0 yang umum dipakai kampus di Indonesia
const POINT = { A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, D: 1, E: 0 }

function parse(args) {
  const items = []
  let prev = null
  for (let i = 0; i < args.length; i++) {
    const t = String(args[i])
    let m = t.match(/^(?:lama|ipk)[=:]([\d.,]+)[/:](\d+(?:[.,]\d+)?)$/i)
    if (m) {
      prev = { ipk: parseNum(m[1]), sks: parseNum(m[2]) }
      continue
    }
    // "A3", "B+:4", "A-x3"
    m = t.match(/^([a-e])([+-])?[:=*x/]?(\d+(?:[.,]\d+)?)$/i)
    if (m) {
      const g = (m[1] + (m[2] || '')).toUpperCase()
      if (!(g in POINT)) return { error: `Nilai "${g}" tidak dikenal` }
      items.push({ g, sks: parseNum(m[3]) })
      continue
    }
    // "A" lalu "3" sebagai dua argumen terpisah
    m = t.match(/^([a-e])([+-])?$/i)
    if (m && args[i + 1] && /^\d+([.,]\d+)?$/.test(args[i + 1])) {
      const g = (m[1] + (m[2] || '')).toUpperCase()
      if (!(g in POINT)) return { error: `Nilai "${g}" tidak dikenal` }
      items.push({ g, sks: parseNum(args[++i]) })
      continue
    }
    return { error: `Tidak mengerti "${t}"` }
  }
  return { items, prev }
}

let handler = async (m, { args, usedPrefix }) => {
  const help = () =>
    m.reply(
      panel(
        'HITUNG IPK',
        [
          { head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}ipk A3 B+3 A-2 C4`, `${usedPrefix}ipk A 3 B 3 C 2  (boleh dipisah spasi)`, `${usedPrefix}ipk A3 B3 lama=3.5/40  (IPK kumulatif)`] },
          { head: '📊 *SKALA NILAI*', lines: ['A=4 • A-=3,7 • B+=3,3 • B=3 • B-=2,7', 'C+=2,3 • C=2 • C-=1,7 • D=1 • E=0'] }
        ],
        { tip: '💡 Skala tiap kampus bisa berbeda. Ini skala 4.0 yang paling umum.' }
      )
    )
  if (!(args || []).length) return help()
  const { items, prev, error } = parse(args || [])
  if (error) return m.reply(`${error}.\nContoh: ${usedPrefix}ipk A3 B+3 C2`)
  if (!items.length || items.length > 30) return help()
  if (items.some((x) => !(x.sks > 0 && x.sks <= 24))) return m.reply('SKS tiap mata kuliah harus antara 1 sampai 24.')
  if (prev && !(prev.ipk >= 0 && prev.ipk <= 4 && prev.sks > 0)) return m.reply('Format IPK lama salah. Contoh: lama=3.5/40 (IPK 3,5 dari 40 SKS).')

  const sks = items.reduce((a, x) => a + x.sks, 0)
  const mutu = items.reduce((a, x) => a + POINT[x.g] * x.sks, 0)
  const ip = mutu / sks
  const sections = [
    { head: '📚 *MATA KULIAH*', lines: items.map((x, i) => `${i + 1}. Nilai ${x.g} (${num(POINT[x.g], 1)}) × ${num(x.sks, 1)} SKS = ${num(POINT[x.g] * x.sks, 1)}`) },
    { head: '🎯 *HASIL SEMESTER*', lines: [`Total SKS : ${num(sks, 1)}`, `Total mutu : ${num(mutu, 2)}`, `*IP Semester : ${num(ip, 2)}*`] }
  ]
  if (prev) {
    const tot = prev.sks + sks
    const cum = (prev.ipk * prev.sks + mutu) / tot
    sections.push({ head: '🏆 *IPK KUMULATIF*', lines: [`IPK lama : ${num(prev.ipk, 2)} (${num(prev.sks, 1)} SKS)`, `Total SKS : ${num(tot, 1)}`, `*IPK sekarang : ${num(cum, 2)}*`] })
  }
  m.reply(panel('HASIL IPK', sections, { tip: '💡 Hasil dibulatkan 2 desimal. Cek kebijakan pembulatan kampusmu.' }))
}
handler.help = ['ipk <nilai><sks> ... [lama=<ipk>/<sks>]', 'hitungipk <nilai><sks> ... [lama=<ipk>/<sks>]', 'ipsemester <nilai><sks> ... [lama=<ipk>/<sks>]']
handler.tags = ['tools']
handler.command = /^(ipk|hitungipk|ipsemester|hitu|ips)$/i

module.exports = handler
