// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/zodiak.js
// Perubahan: HANYA alias bebas yang dipasang — command 'zodiak'/'zodiac' SUDAH dipakai target
// (plugins/tools/zodiac.js, /^zodia[kc]$/i) sehingga dibuang; file ini memakai nama shio.js
// dengan command shio. Perilaku disesuaikan: menerima tahun saja (".shio 1990") atau tanggal
// lahir lengkap (".shio 17-08-2000", menampilkan zodiak + shio + usia). Kontrak engine
// dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const SIGNS = [
  // [bulan, tanggal awal, nama, emoji, elemen, sifat]
  [1, 20, 'Aquarius', '♒', 'Udara', 'mandiri, kreatif, dan suka ide baru'],
  [2, 19, 'Pisces', '♓', 'Air', 'perasa, imajinatif, dan penuh empati'],
  [3, 21, 'Aries', '♈', 'Api', 'berani, energik, dan suka tantangan'],
  [4, 20, 'Taurus', '♉', 'Tanah', 'setia, sabar, dan menyukai kenyamanan'],
  [5, 21, 'Gemini', '♊', 'Udara', 'ramah, cepat belajar, dan pandai bicara'],
  [6, 21, 'Cancer', '♋', 'Air', 'penyayang, protektif, dan menghargai keluarga'],
  [7, 23, 'Leo', '♌', 'Api', 'percaya diri, murah hati, dan suka memimpin'],
  [8, 23, 'Virgo', '♍', 'Tanah', 'teliti, praktis, dan rapi'],
  [9, 23, 'Libra', '♎', 'Udara', 'adil, diplomatis, dan cinta harmoni'],
  [10, 23, 'Scorpio', '♏', 'Air', 'gigih, intuitif, dan penuh determinasi'],
  [11, 22, 'Sagitarius', '♐', 'Api', 'optimis, petualang, dan jujur'],
  [12, 22, 'Capricorn', '♑', 'Tanah', 'disiplin, bertanggung jawab, dan ambisius']
]
const SHIO = ['Tikus', 'Kerbau', 'Macan', 'Kelinci', 'Naga', 'Ular', 'Kuda', 'Kambing', 'Monyet', 'Ayam', 'Anjing', 'Babi']

function zodiac(month, day) {
  // tanda yang dimulai pada atau sebelum tanggal ini; sebelum 20 Januari = Capricorn
  let found = SIGNS[SIGNS.length - 1]
  for (const s of SIGNS) if (month > s[0] || (month === s[0] && day >= s[1])) found = s
  return found
}
const shioOf = (year) => SHIO[(((year - 4) % 12) + 12) % 12]

function parseDate(input) {
  const m = String(input).match(/^(\d{1,2})[-/. ](\d{1,2})(?:[-/. ](\d{4}))?$/)
  if (!m) return null
  const day = Number(m[1])
  const month = Number(m[2])
  const year = m[3] ? Number(m[3]) : null
  const probe = new Date(Date.UTC(year || 2000, month - 1, day))
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null
  return { day, month, year }
}

function age(y, m, d) {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
  let years = now.getFullYear() - y
  let months = now.getMonth() + 1 - m
  let days = now.getDate() - d
  if (days < 0) {
    months--
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate()
  }
  if (months < 0) {
    years--
    months += 12
  }
  return { years, months, days }
}

let handler = async (m, { args, usedPrefix }) => {
  const input = (args || []).join(' ').trim()
  const yearOnly = input.match(/^(\d{4})$/)
  if (yearOnly) {
    const year = Number(yearOnly[1])
    if (year < 1900 || year > 2100) return m.reply('Tahun harus 1900 - 2100.')
    return m.reply(`*SHIO*\n\n▬ *Tahun:* ${year}\n▬ *Shio:* ${shioOf(year)}\n\n_Catatan: shio mengikuti tahun Imlek, jadi kelahiran Januari-Februari bisa masuk shio tahun sebelumnya._\n_Hiburan semata, bukan ramalan pasti._`)
  }
  const d = parseDate(input)
  if (!d) return m.reply(`Masukkan tahun atau tanggal lahir.\nContoh: ${usedPrefix}shio 1990\nContoh: ${usedPrefix}shio 17-08-2000`)

  const [, , name, icon, element, trait] = zodiac(d.month, d.day)
  const lines = ['*ZODIAK & SHIO*', '', `▬ *Zodiak:* ${icon} ${name} (elemen ${element})`, `▬ *Sifat umum:* ${trait}`]
  if (d.year) {
    lines.push(`▬ *Shio:* ${shioOf(d.year)}`)
    const a = age(d.year, d.month, d.day)
    if (a.years >= 0) lines.push(`▬ *Usia:* ${a.years} tahun ${a.months} bulan ${a.days} hari`)
    if (d.month <= 2) lines.push('', '_Catatan: shio mengikuti tahun Imlek, jadi kelahiran Januari-Februari bisa masuk shio tahun sebelumnya._')
  }
  lines.push('', '_Hiburan semata, bukan ramalan pasti._')
  m.reply(lines.join('\n'))
}
handler.help = ['shio <tahun> | <tgl-bln-tahun>']
handler.tags = ['tools']
handler.command = /^shio$/i

module.exports = handler
