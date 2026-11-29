// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/diskon.js
// Perubahan: helper rp/parseAmount sumber di-port inline; parseAmount sumber membuang pemisah
// desimal — di sini dipakai parseMoney yang menangani desimal dengan benar; kontrak engine
// dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`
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

let handler = async (m, { args, usedPrefix }) => {
  const price = parseMoney((args || [])[0])
  const percents = (args || []).slice(1).map((a) => Number(String(a).replace('%', '').replace(',', '.')))
  if (!price || !percents.length || percents.some((p) => !(p >= 0 && p <= 100))) {
    return m.reply(`Format: ${usedPrefix}diskon <harga> <diskon%> [diskon2%]\nContoh: ${usedPrefix}diskon 250000 30\nBertingkat: ${usedPrefix}diskon 1jt 20 10`)
  }
  let final = price
  const steps = percents.map((p) => {
    const cut = final * (p / 100)
    final -= cut
    return `• Diskon ${p}% : -${rp(cut)} → ${rp(final)}`
  })
  const saved = price - final
  m.reply(
    ['*KALKULATOR DISKON*', '', `▬ *Harga awal:* ${rp(price)}`, ...steps, '', `▬ *Harga akhir:* ${rp(final)}`, `▬ *Hemat:* ${rp(saved)} (${((saved / price) * 100).toFixed(1)}%)`].join('\n')
  )
}
handler.help = ['diskon <harga> <diskon%> [diskon2%]', 'discount <harga> <diskon%> [diskon2%]']
handler.tags = ['tools']
handler.command = /^(diskon|discount|disc)$/i

module.exports = handler
