// Diadaptasi dari xorizn-bot src/plugins/tools/tabungan.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; panel/rp/num/parseMoney/parseNum sumber di-inline
// (target tidak punya lib/uitext). Rumus bunga majemuk bulanan dipertahankan.
// Command dipertahankan: tabungan, nabung, bungamajemuk, compound.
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

let handler = async (m, { args, usedPrefix }) => {
  const help = () =>
    m.reply(
      panel('SIMULASI TABUNGAN', [
        { head: '📖 *HITUNG HASIL*', lines: [`${usedPrefix}tabungan <setoran/bln> <bunga %/thn> <tahun> [modal awal]`, `Contoh: ${usedPrefix}tabungan 500rb 6 10`, `Contoh: ${usedPrefix}tabungan 1jt 5 15 10jt`] },
        { head: '🎯 *HITUNG TARGET*', lines: [`${usedPrefix}tabungan target <jumlah> <bunga %/thn> <tahun> [modal awal]`, `Contoh: ${usedPrefix}tabungan target 100jt 6 5`] }
      ], { tip: '💡 Satuan: rb/k = ribu, jt = juta, m = miliar. Bunga dihitung majemuk bulanan.' })
    )
  const target = (args[0] || '').toLowerCase() === 'target'
  const a = target ? args.slice(1) : args
  const amount = parseMoney(a[0])
  const rate = parseNum(a[1])
  const years = parseNum(a[2])
  const init = a[3] === undefined ? 0 : parseMoney(a[3])
  if (amount === null || rate === null || years === null || init === null) return help()
  if (!(amount > 0) || !(rate >= 0 && rate <= 100) || !(years >= 1 && years <= 60) || !Number.isInteger(years)) {
    return m.reply('Nilai tidak masuk akal. Ketentuan: jumlah > 0, bunga 0-100 %/tahun, lama 1-60 tahun (bilangan bulat).')
  }
  const n = years * 12
  const r = rate / 100 / 12
  const grow = Math.pow(1 + r, n)
  const annuity = r === 0 ? n : (grow - 1) / r
  if (target) {
    const need = (amount - init * grow) / annuity
    if (need <= 0) return m.reply(`Modal awal ${rp(init)} saja sudah cukup mencapai ${rp(amount)} dalam ${years} tahun. 🎉`)
    const put = need * n
    return m.reply(
      panel('TARGET NABUNG', [
        { head: '🎯 *TARGET*', lines: [`Target : ${rp(amount)}`, `Jangka waktu : ${years} tahun (${n} bulan)`, `Bunga : ${num(rate)} % per tahun`, init ? `Modal awal : ${rp(init)}` : null].filter(Boolean) },
        { head: '💰 *YANG HARUS DISETOR*', lines: [`*Per bulan : ${rp(need)}*`, `Total setoran : ${rp(put + init)}`, `Bunga yang didapat : ${rp(amount - put - init)}`] }
      ], { tip: '💡 Ilustrasi, belum memperhitungkan pajak bunga, biaya, dan inflasi.' })
    )
  }
  const fv = init * grow + amount * annuity
  const deposits = init + amount * n
  await m.reply(
    panel('SIMULASI TABUNGAN', [
      { head: '📝 *INPUT*', lines: [`Setoran per bulan : ${rp(amount)}`, `Bunga : ${num(rate)} % per tahun`, `Jangka waktu : ${years} tahun (${n} bulan)`, init ? `Modal awal : ${rp(init)}` : null].filter(Boolean) },
      { head: '📈 *HASIL*', lines: [`Total setoran : ${rp(deposits)}`, `Bunga yang didapat : ${rp(fv - deposits)}`, `*Saldo akhir : ${rp(fv)}*`] }
    ], { tip: '💡 Ilustrasi, belum memperhitungkan pajak bunga, biaya, dan inflasi.' })
  )
}
handler.help = ['tabungan <setoran/bln> <bunga> <tahun>']
handler.tags = ['tools']
handler.command = /^(tabungan|nabung|bungamajemuk|compound|tabu|bun|cmp)$/i

module.exports = handler
