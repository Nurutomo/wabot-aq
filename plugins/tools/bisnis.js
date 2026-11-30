// Diadaptasi dari xorizn-bot src/plugins/tools/bisnis.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; panel/rp/num/parseMoney/parseNum sumber di-inline
// (target tidak punya lib/uitext). Rumus margin/markup/harga jual/inflasi/ROI dipertahankan.
// Command dipertahankan: margin, hargajual, inflasi, roi.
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
const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`
const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })
const UNIT = { k: 1e3, rb: 1e3, ribu: 1e3, jt: 1e6, juta: 1e6, m: 1e9, miliar: 1e9, t: 1e12, triliun: 1e12 }
function parseMoney(raw) {
  let s = String(raw ?? '').toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '')
  const m = s.match(/^([\d.,]+)(k|rb|ribu|jt|juta|m|miliar|t|triliun)?$/)
  if (!m) return null
  let n = m[1]
  if (/^\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, '')
  else if (/^\d{1,3}(,\d{3})+$/.test(n)) n = n.replace(/,/g, '')
  else n = n.replace(',', '.')
  const v = Number(n) * (UNIT[m[2]] || 1)
  return Number.isFinite(v) && v >= 0 ? v : null
}
const parseNum = (raw) => {
  const v = Number(String(raw ?? '').replace(',', '.'))
  return Number.isFinite(v) ? v : null
}

let handler = async (m, { command, args, usedPrefix }) => {
  const _ALIASMAP = { 'har': 'hargajual', 'infl': 'inflasi' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const bad = (ex) => m.reply(`Format salah.\nContoh: ${usedPrefix}${command} ${ex}\nSatuan: rb/k = ribu, jt = juta, m = miliar.`)
  if (command === 'margin') {
    const modal = parseMoney(args[0])
    const jual = parseMoney(args[1])
    if (!(modal > 0) || !(jual > 0)) return bad('80rb 100rb   (modal, harga jual)')
    const laba = jual - modal
    return m.reply(panel('MARGIN & MARKUP', [
      { head: '📝 *DATA*', lines: [`Modal (HPP) : ${rp(modal)}`, `Harga jual : ${rp(jual)}`] },
      { head: '📈 *HASIL*', lines: [`${laba >= 0 ? 'Laba' : 'Rugi'} per unit : *${rp(Math.abs(laba))}*`, `Margin (laba ÷ harga jual) : *${num((laba / jual) * 100)}%*`, `Markup (laba ÷ modal) : *${num((laba / modal) * 100)}%*`] }
    ], { tip: '💡 Margin dihitung dari harga jual, markup dari modal.' }))
  }
  if (command === 'hargajual') {
    const modal = parseMoney(args[0])
    const p = parseNum(args[1])
    if (!(modal > 0) || p === null || p <= 0 || p >= 1000) return bad('100rb 30   (modal, target laba %)')
    const byMarkup = modal * (1 + p / 100)
    const byMargin = p < 100 ? modal / (1 - p / 100) : null
    return m.reply(panel('HARGA JUAL', [
      { head: '📝 *DATA*', lines: [`Modal : ${rp(modal)}`, `Target laba : ${num(p)}%`] },
      { head: '💰 *HARGA JUAL*', lines: [`Dengan markup ${num(p)}% (dari modal) : *${rp(byMarkup)}*`, byMargin && `Dengan margin ${num(p)}% (dari harga jual) : *${rp(byMargin)}*`].filter(Boolean) }
    ], { tip: '💡 Pilih salah satu cara menghitung laba, jangan dicampur.' }))
  }
  if (command === 'inflasi') {
    const harga = parseMoney(args[0])
    const r = parseNum(args[1])
    const y = parseNum(args[2])
    if (!(harga > 0) || r === null || r < -50 || r > 100 || !Number.isInteger(y) || y < 1 || y > 100) return bad('100jt 5 10   (harga sekarang, inflasi %/tahun, tahun)')
    const f = harga * (1 + r / 100) ** y
    return m.reply(panel('PROYEKSI INFLASI', [
      { head: '📝 *DATA*', lines: [`Harga sekarang : ${rp(harga)}`, `Inflasi : ${num(r)}% per tahun`, `Jangka waktu : ${y} tahun`] },
      { head: '📈 *HASIL*', lines: [`Harga di masa depan : *${rp(f)}*`, `Naik : ${rp(f - harga)} (${num((f / harga - 1) * 100)}%)`, `Daya beli ${rp(harga)} nanti setara : ${rp(harga / (1 + r / 100) ** y)} hari ini`] }
    ], { tip: '💡 Perkiraan sederhana dengan inflasi tetap tiap tahun.' }))
  }
  const modal = parseMoney(args[0])
  const akhir = parseMoney(args[1])
  const th = args[2] === undefined ? null : parseNum(args[2])
  if (!(modal > 0) || akhir === null || (args[2] !== undefined && !(th > 0 && th <= 100))) return bad('10jt 15jt 2   (modal, nilai akhir, [lama tahun])')
  const gain = akhir - modal
  const lines = [`Modal : ${rp(modal)}`, `Nilai akhir : ${rp(akhir)}`, `${gain >= 0 ? 'Untung' : 'Rugi'} : ${rp(Math.abs(gain))}`, `*ROI : ${gain >= 0 ? '+' : ''}${num((gain / modal) * 100)}%*`]
  if (th && akhir > 0) lines.push(`Per tahun (CAGR) : *${num(((akhir / modal) ** (1 / th) - 1) * 100)}%* selama ${num(th)} tahun`)
  return m.reply(panel('ROI INVESTASI', [{ head: '📊 *HASIL*', lines }], { tip: '💡 ROI = (nilai akhir − modal) ÷ modal. CAGR = rata-rata pertumbuhan per tahun.' }))
}
handler.help = ['margin <modal> <jual>', 'hargajual <modal> <laba%>']
handler.tags = ['tools']
handler.command = /^(margin|hargajual|inflasi|roi|har|infl)$/i

module.exports = handler
