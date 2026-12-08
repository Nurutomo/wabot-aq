// Migrated from plugins-foreign/rara-rewrite/rara-otherB-barista.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-barista.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-barista.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/barista.js): Resep kopi & mocktail: list/daftar, kopi <nama>, mocktail <nama>, acak/random; tiap resep berisi bahan, langkah, dan tips.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Resep ditulis ulang dengan kata-kata sendiri (bukan salinan tabel sumber).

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
  name: 'barista',
  alias: ['barista', 'bari'],
  category: 'smart',
  description: 'Resep kopi & mocktail langkah demi langkah',
  usage: '.barista <kopi|mocktail|acak>'
}

const COFFEE = [
  { name: 'Kopi Tubruk', level: 'Mudah', time: '5 mnt', ing: ['2 sdm kopi robusta giling sedang', '200 ml air mendidih', 'gula sesuai selera'], steps: ['Masukkan kopi ke gelas', 'Tuang air mendidih, aduk sekali', 'Diamkan 3 menit sampai ampas mengendap', 'Tambah gula, aduk pelan, sajikan'], tip: 'Jangan aduk berkali-kali supaya ampas cepat turun.' },
  { name: 'Espresso', level: 'Mudah', time: '3 mnt', ing: ['18 g kopi giling halus', '36 ml air panas 93°C'], steps: ['Padatkan kopi di portafilter', 'Ekstrak 25-30 detik', 'Sajikan 36 ml dengan crema di atas'], tip: 'Gilingan terlalu halus bikin pahit, terlalu kasar bikin asam.' },
  { name: 'Cappuccino', level: 'Sedang', time: '5 mnt', ing: ['1 shot espresso', '60 ml susu segar', '60 ml foam susu'], steps: ['Seduh 1 shot espresso', 'Panaskan susu sampai 65°C dan buat microfoam', 'Tuang susu ke espresso, tutup dengan foam setebal 1 cm'], tip: 'Susu jangan lewat 70°C, rasanya jadi gosong.' },
  { name: 'Es Kopi Susu Gula Aren', level: 'Mudah', time: '5 mnt', ing: ['1 shot espresso atau 100 ml kopi tubruk pekat', '150 ml susu dingin', '2 sdm gula aren cair', 'es batu'], steps: ['Tuang gula aren ke gelas', 'Masukkan es batu', 'Tuang susu dingin', 'Tuang kopi perlahan di atasnya'], tip: 'Tuang kopi terakhir supaya lapisannya cantik.' },
  { name: 'V60 Pour Over', level: 'Sulit', time: '3 mnt', ing: ['15 g kopi giling sedang', '250 ml air 92°C', 'filter kertas V60'], steps: ['Bilas filter dengan air panas', 'Masukkan kopi, ratakan', 'Tuang 30 ml dulu, tunggu 30 detik (blooming)', 'Tuang sisa air melingkar sampai 250 ml'], tip: 'Tuang pelan dan jaga permukaan air tetap rata.' },
  { name: 'Cold Brew', level: 'Mudah', time: '12-16 jam', ing: ['100 g kopi giling kasar', '1 liter air suhu ruang', 'saringan kain/filter'], steps: ['Campur kopi dan air dalam wadah', 'Tutup, simpan di kulkas 12-16 jam', 'Saring sampai bening', 'Sajikan dingin dengan es'], tip: 'Tahan 7 hari di kulkas; rasanya lebih halus dari es kopi biasa.' }
]
const MOCKTAIL = [
  { name: 'Virgin Mojito', level: 'Mudah', time: '3 mnt', ing: ['10 lembar daun mint', '1 sdm gula', '30 ml air jeruk nipis', 'air soda', 'es batu'], steps: ['Tekan pelan mint, gula, dan jeruk nipis di gelas', 'Isi es batu', 'Tuang air soda, aduk pelan', 'Hias dengan daun mint'], tip: 'Jangan tekan mint terlalu keras, pahitnya keluar.' },
  { name: 'Es Teh Melati Madu', level: 'Mudah', time: '5 mnt', ing: ['1 kantong teh melati', '200 ml air panas', '1 sdm madu', 'es batu', 'irisan lemon'], steps: ['Seduh teh 3 menit', 'Angkat kantong, larutkan madu selagi hangat', 'Dinginkan, tuang ke gelas berisi es', 'Tambah irisan lemon'], tip: 'Madu masuk saat teh masih hangat supaya larut sempurna.' },
  { name: 'Berry Smoothie', level: 'Mudah', time: '5 mnt', ing: ['100 g stroberi/beri beku', '150 ml susu', '1 pisang', '1 sdm madu'], steps: ['Masukkan semua bahan ke blender', 'Blender 1 menit sampai halus', 'Tuang ke gelas, sajikan dingin'], tip: 'Buah beku bikin tekstur kental tanpa es batu.' },
  { name: 'Es Timun Serai', level: 'Mudah', time: '10 mnt', ing: ['1 timun, iris tipis', '1 batang serai, memarkan', '1 sdm gula', '300 ml air', 'es batu'], steps: ['Rebus serai dengan air dan gula 5 menit', 'Dinginkan', 'Masukkan irisan timun ke gelas berisi es', 'Tuang air serai dingin'], tip: 'Minuman segar penawar dahaga; serai jangan direbus terlalu lama.' }
]
function showRecipe(r) {
  let t = '☕ *' + r.name + '*\nLevel: ' + r.level + ' • ' + r.time + '\n\n*Bahan:*\n'
  r.ing.forEach((x) => { t += '• ' + x + '\n' })
  t += '\n*Langkah:*\n'
  r.steps.forEach((x, i) => { t += (i + 1) + '. ' + x + '\n' })
  t += '\n💡 ' + r.tip
  return t
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)] }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const query = args.slice(1).join(' ').toLowerCase()
  if (sub === 'kopi' || sub === 'coffee') {
    const r = query ? COFFEE.find((x) => x.name.toLowerCase().includes(query)) : null
    if (query && !r) return m.reply('❌ Kopi "' + query + '" tidak ada. Lihat: ' + p + 'barista daftar')
    return m.reply(showRecipe(r || pick(COFFEE)))
  }
  if (sub === 'mocktail' || sub === 'nonalcohol') {
    const r = query ? MOCKTAIL.find((x) => x.name.toLowerCase().includes(query)) : null
    if (query && !r) return m.reply('❌ Mocktail "' + query + '" tidak ada. Lihat: ' + p + 'barista daftar')
    return m.reply(showRecipe(r || pick(MOCKTAIL)))
  }
  if (sub === 'acak' || sub === 'random') {
    return m.reply(showRecipe(Math.random() < 0.6 ? pick(COFFEE) : pick(MOCKTAIL)))
  }
  if (sub === 'daftar' || sub === 'list' || !sub) {
    let t = '☕ *Menu Barista*\n\n*Kopi:*\n'
    COFFEE.forEach((r) => { t += '• ' + r.name + ' (' + r.level + ', ' + r.time + ')\n' })
    t += '\n*Mocktail:*\n'
    MOCKTAIL.forEach((r) => { t += '• ' + r.name + ' (' + r.level + ', ' + r.time + ')\n' })
    t += '\nLihat resep: ' + p + 'barista kopi <nama>\nAcak: ' + p + 'barista acak'
    return m.reply(t)
  }
  return m.reply('☕ *Barista*\n\n' + p + 'barista daftar — semua resep\n' + p + 'barista kopi <nama>\n' + p + 'barista mocktail <nama>\n' + p + 'barista acak')
}

handler.command = ['barista', 'bari']
handler.help = ['.barista <kopi|mocktail|acak>']
handler.tags = ['smart']
module.exports = handler