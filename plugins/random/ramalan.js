// Diadaptasi dari xorizn-bot src/plugins/fun/ramalan.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; tabel zodiak + fungsi zodiac di-inline dari
// sumber src/plugins/tools/zodiak.js (hanya nama zodiak yang dipakai); fungsi seeded di-inline
// (ramalan deterministik per zodiak+tanggal, sama sepanjang hari). Tanpa API, tanpa dep baru.
// Command dipertahankan: ramalan, horoskop.
const SIGNS = ['aquarius', 'pisces', 'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagitarius', 'capricorn']
const ZODIAC_START = [[1, 20, 'aquarius'], [2, 19, 'pisces'], [3, 21, 'aries'], [4, 20, 'taurus'], [5, 21, 'gemini'], [6, 21, 'cancer'], [7, 23, 'leo'], [8, 23, 'virgo'], [9, 23, 'libra'], [10, 23, 'scorpio'], [11, 22, 'sagitarius'], [12, 22, 'capricorn']]
function zodiac(month, day) {
  let found = 'capricorn'
  for (const [mo, d, name] of ZODIAC_START) if (month > mo || (month === mo && day >= d)) found = name
  return found
}
const LOVE = ['Obrolan ringan hari ini bisa jadi awal kedekatan.', 'Dengarkan lebih banyak, bicara secukupnya.', 'Tunjukkan perhatian lewat hal kecil.', 'Hindari baper berlebihan, nikmati prosesnya.', 'Kejujuran membuat hubungan lebih tenang.']
const WORK = ['Fokus satu tugas dulu, jangan semuanya sekaligus.', 'Ide lamamu layak dicoba lagi.', 'Kerja sama tim membawa hasil lebih baik.', 'Catat target kecil dan selesaikan satu per satu.', 'Jangan ragu bertanya kalau belum paham.']
const MONEY = ['Tahan dulu belanja impulsif.', 'Ada peluang rezeki kecil, syukuri.', 'Rapikan catatan pengeluaranmu.', 'Menabung sedikit tapi rutin lebih baik.', 'Pertimbangkan dua kali sebelum meminjam.']
const TIPS = ['Minum air yang cukup.', 'Jangan lupa istirahat.', 'Rapikan meja kerjamu.', 'Telepon orang yang kamu sayang.', 'Jalan kaki sebentar hari ini.']
function seeded(seed) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296)
}
const stars = (r) => '⭐'.repeat(1 + Math.floor(r() * 5))

let handler = async (m, { args, usedPrefix }) => {
  const raw = (args[0] || '').toLowerCase()
  let sign = SIGNS.find((s) => s === raw || (raw.length >= 3 && s.startsWith(raw)))
  const dm = raw.match(/^(\d{1,2})[-/.](\d{1,2})/)
  if (!sign && dm) sign = zodiac(Number(dm[2]), Number(dm[1]))
  if (!sign) return m.reply(`Masukkan zodiak atau tanggal lahir.\nContoh: ${usedPrefix}ramalan leo  atau  ${usedPrefix}ramalan 17-08\nZodiak: ${SIGNS.join(', ')}`)
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const r = seeded(`${sign}-${today}`)
  const pick = (a) => a[Math.floor(r() * a.length)]
  return m.reply([
    `🔮 *RAMALAN ${sign.toUpperCase()}*`,
    `_${new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long' })}_`,
    '',
    `💘 Cinta ${stars(r)}\n${pick(LOVE)}`,
    '',
    `💼 Karier ${stars(r)}\n${pick(WORK)}`,
    '',
    `💰 Keuangan ${stars(r)}\n${pick(MONEY)}`,
    '',
    `🍀 Angka keberuntungan: ${Math.floor(r() * 99) + 1}`,
    `💡 Saran: ${pick(TIPS)}`,
    '',
    '_Hanya hiburan, bukan ramalan sungguhan._'
  ].join('\n'))
}
handler.help = ['ramalan <zodiak | tgl-bln>', 'horoskop <zodiak | tgl-bln>']
handler.tags = ['fun']
handler.command = /^(ramalan|horoskop|rama|hor)$/i

module.exports = handler
