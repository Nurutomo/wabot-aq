// Migrated from plugins-foreign/rara-rewrite/rara-otherB-astrologi.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-astrologi.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-astrologi.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/astrology.js): Zodiak barat dari tanggal lahir (YYYY-MM-DD atau DD/MM/YYYY): nama, elemen, penguasa, sifat, angka hoki, warna, kecocokan.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Rentang tanggal zodiak memakai batas tropis umum; sifat ditulis ulang dengan kata-kata sendiri.

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'astrologi',
  alias: ['astrologi', 'ast'],
  category: 'smart',
  description: 'Zodiak & karakter dari tanggal lahir',
  usage: '.astrologi <tanggal lahir>'
}

const ZODIAC = [
  { name: 'Aries', start: [3, 21], end: [4, 19], element: 'Api', ruler: 'Mars', traits: 'Berani, terus terang, penuh semangat, kadang terburu-buru', lucky: [1, 9, 19], color: 'Merah', match: ['Leo', 'Sagitarius', 'Gemini'] },
  { name: 'Taurus', start: [4, 20], end: [5, 20], element: 'Tanah', ruler: 'Venus', traits: 'Sabar, setia, menyukai kenyamanan, keras kepala bila sudah yakin', lucky: [2, 6, 24], color: 'Hijau', match: ['Virgo', 'Capricorn', 'Cancer'] },
  { name: 'Gemini', start: [5, 21], end: [6, 20], element: 'Udara', ruler: 'Merkurius', traits: 'Penasaran, komunikatif, cepat beradaptasi, mudah bosan', lucky: [3, 5, 14], color: 'Kuning', match: ['Libra', 'Aquarius', 'Aries'] },
  { name: 'Cancer', start: [6, 21], end: [7, 22], element: 'Air', ruler: 'Bulan', traits: 'Perhatian, peka, protektif pada keluarga, suasana hati berubah-ubah', lucky: [2, 7, 11], color: 'Perak', match: ['Scorpio', 'Pisces', 'Taurus'] },
  { name: 'Leo', start: [7, 23], end: [8, 22], element: 'Api', ruler: 'Matahari', traits: 'Percaya diri, murah hati, suka jadi pusat perhatian, setia kawan', lucky: [1, 5, 19], color: 'Emas', match: ['Aries', 'Sagitarius', 'Libra'] },
  { name: 'Virgo', start: [8, 23], end: [9, 22], element: 'Tanah', ruler: 'Merkurius', traits: 'Teliti, analitis, perfeksionis, suka membantu dengan cara praktis', lucky: [5, 14, 23], color: 'Cokelat', match: ['Taurus', 'Capricorn', 'Cancer'] },
  { name: 'Libra', start: [9, 23], end: [10, 22], element: 'Udara', ruler: 'Venus', traits: 'Adil, diplomatis, menyukai harmoni, sulit memutuskan', lucky: [4, 6, 13], color: 'Pink', match: ['Gemini', 'Aquarius', 'Leo'] },
  { name: 'Scorpio', start: [10, 23], end: [11, 21], element: 'Air', ruler: 'Pluto', traits: 'Intens, setia, misterius, tekad kuat', lucky: [8, 11, 18], color: 'Hitam', match: ['Cancer', 'Pisces', 'Virgo'] },
  { name: 'Sagitarius', start: [11, 22], end: [12, 21], element: 'Api', ruler: 'Jupiter', traits: 'Petualang, optimis, blak-blakan, haus kebebasan', lucky: [3, 9, 22], color: 'Ungu', match: ['Aries', 'Leo', 'Libra'] },
  { name: 'Capricorn', start: [12, 22], end: [1, 19], element: 'Tanah', ruler: 'Saturnus', traits: 'Disiplin, ambisius, sabar meniti jalan, serius', lucky: [4, 8, 22], color: 'Cokelat tua', match: ['Taurus', 'Virgo', 'Pisces'] },
  { name: 'Aquarius', start: [1, 20], end: [2, 18], element: 'Udara', ruler: 'Uranus', traits: 'Mandiri, orisinal, peduli kemanusiaan, susah ditebak', lucky: [4, 7, 11], color: 'Biru langit', match: ['Gemini', 'Libra', 'Sagitarius'] },
  { name: 'Pisces', start: [2, 19], end: [3, 20], element: 'Air', ruler: 'Neptunus', traits: 'Empati tinggi, imajinatif, mudah tersentuh, senang membantu', lucky: [3, 7, 12], color: 'Biru laut', match: ['Cancer', 'Scorpio', 'Capricorn'] }
]
function findZodiac(mo, d) {
  for (const z of ZODIAC) {
    const [sm, sd] = z.start; const [em, ed] = z.end
    const afterStart = mo === sm ? d >= sd : mo > sm
    const beforeEnd = mo === em ? d <= ed : mo < em
    if (sm <= em ? (afterStart && beforeEnd) : (afterStart || beforeEnd)) return z
  }
  return null
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const raw = esc(ctx.text ?? '')
  let mo = 0; let d = 0; let y = 0
  let mm = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (mm) { y = +mm[1]; mo = +mm[2]; d = +mm[3] }
  else { mm = raw.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?$/); if (mm) { d = +mm[1]; mo = +mm[2]; y = mm[3] ? +mm[3] : 0 } }
  if (!mo || mo < 1 || mo > 12 || !d || d < 1 || d > 31) {
    return m.reply('🔮 *Astrologi*\n\nMasukkan tanggal lahirmu.\n\nFormat: ' + p + 'astrologi <tanggal>\nContoh: ' + p + 'astrologi 2000-05-15\natau: ' + p + 'astrologi 15/05/2000')
  }
  const z = findZodiac(mo, d)
  if (!z) return m.reply('❌ Tanggal tidak valid.')
  return m.reply('🔮 *Zodiak: ' + z.name + '*\n\n'
    + 'Tanggal lahir: ' + d + '/' + mo + (y ? '/' + y : '') + '\n'
    + 'Elemen: ' + z.element + ' • Penguasa: ' + z.ruler + '\n'
    + 'Sifat: ' + z.traits + '\n'
    + 'Angka hoki: ' + z.lucky.join(', ') + ' • Warna: ' + z.color + '\n'
    + 'Cocok dengan: ' + z.match.join(', ') + '\n\n_Untuk hiburan saja._')
}

handler.command = ['astrologi', 'ast']
handler.help = ['.astrologi <tanggal lahir>']
handler.tags = ['smart']
module.exports = handler