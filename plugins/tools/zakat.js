// Diadaptasi dari xorizn-bot src/plugins/tools/zakat.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; panel/rp/num/parseMoney/parseNum sumber di-inline
// (target tidak punya lib/uitext). Nisab 85 gram emas & rumus 2,5% dipertahankan.
// Command dipertahankan: zakat, hitungzakat.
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

const NISAB_GRAM = 85

let handler = async (m, { args, usedPrefix }) => {
  const sub = (args[0] || '').toLowerCase()
  const help = () =>
    m.reply(
      panel('KALKULATOR ZAKAT', [
        { head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}zakat maal <total harta> <harga emas/gram>`, `${usedPrefix}zakat penghasilan <gaji per bulan> <harga emas/gram>`, `${usedPrefix}zakat fitrah <jumlah jiwa> <harga beras/kg>`] },
        { head: '💡 *CONTOH*', lines: [`${usedPrefix}zakat maal 250jt 1,4jt`, `${usedPrefix}zakat penghasilan 8jt 1,4jt`, `${usedPrefix}zakat fitrah 4 15rb`] }
      ], { tip: '💡 Harga emas & beras isi sesuai harga hari ini (cek di toko emas / pasar). Satuan: rb, jt, m.' })
    )
  if (!['maal', 'harta', 'penghasilan', 'profesi', 'fitrah'].includes(sub)) return help()
  if (sub === 'fitrah') {
    const jiwa = parseNum(args[1])
    const beras = parseMoney(args[2])
    if (!Number.isInteger(jiwa) || jiwa < 1 || jiwa > 200 || !(beras > 0)) return help()
    return m.reply(
      panel('ZAKAT FITRAH', [
        { head: '📝 *PERHITUNGAN*', lines: [`Jumlah jiwa : ${jiwa}`, `Per jiwa : 2,5 kg beras`, `Harga beras : ${rp(beras)} / kg`] },
        { head: '💰 *HASIL*', lines: [`Per jiwa : ${rp(2.5 * beras)}`, `*Total : ${rp(jiwa * 2.5 * beras)}*`, `Setara beras : ${num(jiwa * 2.5, 1)} kg`] }
      ], { tip: '💡 Besaran fitrah mengikuti ketetapan BAZNAS/Kemenag setempat. Dibayar sebelum salat Idulfitri.' })
    )
  }
  const amount = parseMoney(args[1])
  const gold = parseMoney(args[2])
  if (!(amount > 0) || !(gold > 0)) return help()
  const nisabYear = NISAB_GRAM * gold
  const maal = sub === 'maal' || sub === 'harta'
  if (maal) {
    const wajib = amount >= nisabYear
    return m.reply(
      panel('ZAKAT MAAL', [
        { head: '📝 *DATA*', lines: [`Total harta : ${rp(amount)}`, `Harga emas : ${rp(gold)} / gram`, `Nisab (${NISAB_GRAM} gram emas) : ${rp(nisabYear)}`] },
        { head: '💰 *HASIL*', lines: wajib ? [`Status : ✅ Wajib zakat`, `*Zakat 2,5% : ${rp(amount * 0.025)}*`] : [`Status : ❌ Belum mencapai nisab`, `Kurang : ${rp(nisabYear - amount)}`] }
      ], { tip: '💡 Syarat: harta dimiliki penuh & mencapai nisab selama satu tahun (haul). Konsultasi ke BAZNAS/ulama untuk kasus khusus.' })
    )
  }
  const nisabMonth = nisabYear / 12
  const wajib = amount >= nisabMonth
  await m.reply(
    panel('ZAKAT PENGHASILAN', [
      { head: '📝 *DATA*', lines: [`Penghasilan/bulan : ${rp(amount)}`, `Harga emas : ${rp(gold)} / gram`, `Nisab (${NISAB_GRAM} gram ÷ 12 bulan) : ${rp(nisabMonth)}/bulan`] },
      { head: '💰 *HASIL*', lines: wajib ? [`Status : ✅ Wajib zakat`, `*Zakat 2,5% : ${rp(amount * 0.025)} / bulan*`, `Per tahun : ${rp(amount * 0.025 * 12)}`] : [`Status : ❌ Belum mencapai nisab`, `Kurang : ${rp(nisabMonth - amount)} / bulan`] }
    ], { tip: '💡 Mengikuti panduan BAZNAS (nisab 85 gram emas per tahun). Boleh dibayar bulanan atau sekaligus.' })
  )
}
handler.help = ['zakat maal|penghasilan|fitrah ...']
handler.tags = ['tools']
handler.command = /^(zakat|hitungzakat|htng)$/i

module.exports = handler
