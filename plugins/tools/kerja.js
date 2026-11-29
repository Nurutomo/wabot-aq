// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/kerja.js
// Perubahan: helper panel/rp/num/parseMoney/parseNum sumber (lib/uitext) di-port inline; kontrak
// engine dipetakan ke kontrak target (m, { command, args, usedPrefix }).
// Catatan konflik: command sumber hanya thr/lembur/karat — 'kerja' BUKAN command sumber, jadi
// tidak bentrok dengan plugins/game/work.js (command /^kerja$/i). Nama file dipertahankan.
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

// hitung kelipatan upah sejam. tiers = [[jam di tingkat ini, pengali], ...] (tingkat terakhir tanpa batas)
function overtime(hours, tiers) {
  let left = hours
  let mult = 0
  const detail = []
  tiers.forEach(([cap, m], i) => {
    const h = i === tiers.length - 1 ? left : Math.min(left, cap)
    if (h > 0) {
      mult += h * m
      detail.push({ h, m })
      left -= h
    }
  })
  return { mult, detail }
}

const MODES = {
  kerja: ['hari kerja biasa', [[1, 1.5], [Infinity, 2]]],
  libur6: ['hari libur (6 hari kerja/minggu)', [[7, 2], [1, 3], [Infinity, 4]]],
  libur5: ['hari libur (5 hari kerja/minggu)', [[8, 2], [1, 3], [Infinity, 4]]]
}

let handler = async (m, { command, args, usedPrefix }) => {
  const bad = (ex) => m.reply(`Format salah.\nContoh: ${usedPrefix}${command} ${ex}`)

  if (command === 'thr') {
    const gaji = parseMoney((args || [])[0])
    const mt = String((args || [])[1] || '').toLowerCase().match(/^(\d+(?:[.,]\d+)?)(th|tahun|bln|bulan)?$/)
    if (!(gaji > 0) || !mt) return bad('5jt 8   (gaji+tunjangan tetap, masa kerja dalam bulan; "2th" = 2 tahun)')
    const bulan = parseNum(mt[1]) * (/^t/.test(mt[2] || '') ? 12 : 1)
    if (bulan < 1) return m.reply('THR diberikan untuk pekerja dengan masa kerja minimal 1 bulan terus-menerus.')
    const thr = bulan >= 12 ? gaji : (bulan / 12) * gaji
    return m.reply(panel('HITUNG THR', [
      { head: '📝 *DATA*', lines: [`Upah per bulan : ${rp(gaji)}`, `Masa kerja : ${num(bulan, 1)} bulan`] },
      { head: '🎁 *HASIL*', lines: [bulan >= 12 ? 'Rumus : masa kerja ≥ 12 bulan → 1 bulan upah' : `Rumus : masa kerja ÷ 12 × 1 bulan upah (${num(bulan, 1)}/12)`, `*THR : ${rp(thr)}*`] }
    ], { tip: '💡 Upah = gaji pokok + tunjangan tetap. Acuan: aturan THR keagamaan pekerja (PP 36/2021). Cek kebijakan perusahaanmu.' }))
  }

  if (command === 'lembur') {
    const gaji = parseMoney((args || [])[0])
    const jam = parseNum((args || [])[1])
    const mode = (((args || [])[2] || 'kerja')).toLowerCase()
    if (!(gaji > 0) || jam === null || !(jam > 0 && jam <= 24) || !MODES[mode]) return bad('8650000 3   (gaji sebulan, jam lembur; tambah libur6 / libur5 untuk hari libur)')
    const sejam = gaji / 173
    const { mult, detail } = overtime(jam, MODES[mode][1])
    return m.reply(panel('UPAH LEMBUR', [
      { head: '📝 *DATA*', lines: [`Upah sebulan : ${rp(gaji)}`, `Upah sejam (1/173) : ${rp(sejam)}`, `Lembur : ${num(jam, 2)} jam pada ${MODES[mode][0]}`] },
      { head: '⏱️ *PERINCIAN*', lines: detail.map((d) => `${num(d.h, 2)} jam × ${num(d.m, 1)} = ${num(d.h * d.m, 2)} jam upah`) },
      { head: '💰 *HASIL*', lines: [`Total pengali : ${num(mult, 2)} × upah sejam`, `*Upah lembur : ${rp(mult * sejam)}*`] }
    ], { tip: '💡 Rumus umum Kepmenakertrans 102/2004 (upah sejam = 1/173 upah sebulan). Perjanjian kerja bisa berbeda.' }))
  }

  // karat
  const k = parseNum((args || [])[0])
  const gram = (args || [])[1] === undefined ? null : parseNum((args || [])[1])
  if (k === null || k <= 0 || k > 24 || ((args || [])[1] !== undefined && !(gram > 0))) return bad('18   atau   22 10   (karat, [berat gram])')
  const pure = k / 24
  const lines = [`${num(k, 1)} karat = *${num(pure * 100, 2)}%* emas murni`, `Kadar campuran lain : ${num((1 - pure) * 100, 2)}%`]
  if (gram) lines.push(`${num(gram, 2)} gram emas ${num(k, 1)}K mengandung *${num(gram * pure, 3)} gram* emas murni (24K)`)
  return m.reply(panel('KADAR EMAS', [
    { head: '🪙 *HASIL*', lines },
    { head: '📋 *KARAT UMUM*', lines: [24, 22, 18, 14, 10, 9].map((x) => `${x}K = ${num((x / 24) * 100, 1)}%`), plain: false }
  ], { tip: '💡 Di pasaran, emas 24K biasa disebut 99,9% (bukan tepat 100%).' }))
}
handler.help = ['thr <gaji> <masa kerja bln>', 'lembur <gaji> <jam> [libur6|libur5]', 'karat <K> [gram]']
handler.tags = ['tools']
handler.command = /^(thr|lembur|karat)$/i

module.exports = handler
