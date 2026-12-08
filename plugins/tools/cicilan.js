// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/cicilan.js
// Perubahan: helper rp/parseAmount sumber di-port inline; parseAmount sumber membuang pemisah
// desimal ("2,5jt" jadi 25jt) — di sini dipakai parseMoney yang menangani desimal dengan benar;
// kontrak engine dipetakan ke kontrak target.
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
  const P = parseMoney((args || [])[0])
  const rate = Number(String((args || [])[1] || '').replace('%', '').replace(',', '.'))
  const n = parseInt((args || [])[2], 10)
  if (!P || !(rate >= 0 && rate <= 100) || !(n >= 1 && n <= 360)) {
    return m.reply(`Format: ${usedPrefix}cicilan <pokok> <bunga%/tahun> <bulan>\nContoh: ${usedPrefix}cicilan 10jt 12 12`)
  }
  const flatMonthly = (P + P * (rate / 100) * (n / 12)) / n
  const r = rate / 100 / 12
  const anuMonthly = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n))
  m.reply(
    [
      '🏦 *SIMULASI CICILAN*',
      '',
      `▬ *Pokok:* ${rp(P)}`,
      `▬ *Bunga:* ${rate}% / tahun`,
      `▬ *Tenor:* ${n} bulan`,
      '',
      '*Bunga flat*',
      `• Cicilan/bulan: ${rp(Math.round(flatMonthly))}`,
      `• Total bayar: ${rp(Math.round(flatMonthly * n))}`,
      '',
      '*Bunga efektif (anuitas)*',
      `• Cicilan/bulan: ${rp(Math.round(anuMonthly))}`,
      `• Total bayar: ${rp(Math.round(anuMonthly * n))}`,
      '',
      '_Simulasi kasar; biaya admin & asuransi belum termasuk._'
    ].join('\n')
  )
}
handler.help = ['cicilan <pokok> <bunga%/tahun> <bulan>', 'kredit <pokok> <bunga%/tahun> <bulan>', 'pinjaman <pokok> <bunga%/tahun> <bulan>']
handler.tags = ['tools']
handler.command = /^(cicilan|kredit|pinjaman|ci|pinj)$/i

module.exports = handler
