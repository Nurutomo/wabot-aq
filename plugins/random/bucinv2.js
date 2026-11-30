// Migrated from plugins-foreign/rara-rewrite/rara-otherB-bucinv2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-bucinv2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-bucinv2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/couple/lovestruckv2.js): Kirim satu kata-kata bucin/romantis acak tiap dipanggil.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Semua baris ditulis sendiri (bukan salinan data bucin.json sumber).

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
  name: 'bucinv2',
  alias: ['bucinv2', 'buc'],
  category: 'couple',
  description: 'Kata-kata bucin acak',
  usage: '.bucinv2'
}

const LINES = [
  'Kamu itu kayak kopi pagi: sekali kenal, susah dilupain.',
  'Kalau rindu itu utang, aku sudah bangkrut sejak kemarin.',
  'Aku tidak butuh alasan untuk sayang, cukup kamu tetap di sini.',
  'Jarak itu ujian, dan aku memilih lulus bersamamu.',
  'Kamu adalah notifikasi yang paling kutunggu setiap hari.',
  'Bersamamu, hari biasa terasa seperti liburan.',
  'Aku tidak mencari yang sempurna, aku mencari yang mau berjuang bareng.',
  'Kalau kamu bintang, aku rela begadang setiap malam.',
  'Cintaku tidak berisik, tapi selalu ada.',
  'Kamu itu rumah, tempat pulang paling nyaman.',
  'Sejak kenal kamu, lagu galau jadi lagu favoritku.',
  'Aku sayang kamu hari ini, besok, dan seterusnya.',
  'Kalau senyum bisa dibeli, aku sudah borong senyum kamu.',
  'Kamu adalah alasan kenapa aku cek HP terus.',
  'Biarpun dunia berisik, suaramu selalu paling kudengar.',
  'Aku tidak butuh peta, asal tujuannya kamu.',
  'Rindu itu sederhana: ingin dengar kabarmu, itu saja.',
  'Kamu itu seperti hujan sore: datang tiba-tiba, bikin adem.',
  'Aku rela antre panjang, asal di ujungnya ada kamu.',
  'Sayang itu bukan soal kata, tapi soal tetap tinggal.'
]

async function handler(m, ctx = {}) {
  const line = LINES[Math.floor(Math.random() * LINES.length)]
  return m.reply('💕 *Quotes Bucin*\n\n"' + line + '"')
}

handler.command = ['bucinv2', 'buc']
handler.help = ['.bucinv2']
handler.tags = ['couple']
module.exports = handler