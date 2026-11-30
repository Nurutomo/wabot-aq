// Migrated from plugins-foreign/rara-rewrite/rara-gameB-dibalikdapur.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-dibalikdapur.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-dibalikdapur.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/food/dibalikdapur.js — Panduan dapur: tips/konversi/substitusi/suhu/simpan/pasangan (tabel ditulis baru dari pengetahuan dapur umum) + scan barcode via OpenFoodFacts (live, dicek dari VPS). Alias dapur di-drop (bentrok).

const TIPS = [
  'Gunakan sendok bersih saat mengambil bumbu dari wadahnya.',
  'Panaskan wajan dulu sebelum menuang minyak supaya tidak lengket.',
  'Istirahatkan daging 5 menit setelah dimasak agar jusnya merata.',
  'Tambahkan garam sedikit demi sedikit — selalu bisa ditambah, susah dikurangi.',
  'Potong bawang di bawah air mengalir untuk mengurangi perih di mata.',
  'Simpan rempah di wadah kedap udara, jauh dari sinar matahari.',
  'Cicipi masakan sebelum disajikan, sesuaikan rasa di akhir.',
  'Gunakan api sedang untuk menumis bawang — api besar membuatnya gosong.'
]
const KONVERSI = [
  ['1 cup', '240 ml'], ['1/2 cup', '120 ml'], ['1/4 cup', '60 ml'],
  ['1 sdm (sendok makan)', '15 ml'], ['1 sdt (sendok teh)', '5 ml'],
  ['1 cup tepung', '±120 gram'], ['1 cup gula pasir', '±200 gram'],
  ['1 cup mentega', '±225 gram'], ['1 ons', '100 gram'], ['1 liter', '1000 ml']
]
const SUBSTITUSI = [
  ['Telur (1 butir)', '1/4 cup yogurt / 1 sdm chia + 3 sdm air'],
  ['Susu sapi', 'Susu kedelai / santan encer'],
  ['Mentega', 'Margarin / minyak kelapa (takaran sama)'],
  ['Gula pasir', 'Madu (3/4 takaran) / gula aren'],
  ['Tepung terigu', 'Tepung beras (tekstur lebih renyah)'],
  ['Santan', 'Susu + sedikit minyak kelapa'],
  ['Cuka', 'Air lemon / air jeruk nipis'],
  ['Bawang bombay', 'Daun bawang (untuk aroma)']
]
const SUHU = [
  ['Kue bolu', '170-180°C, 25-35 menit'],
  ['Roti', '180-200°C, 20-30 menit'],
  ['Ayam panggang', '200°C, 45-60 menit'],
  ['Ikan bakar', '180°C, 15-20 menit'],
  ['Kue kering', '150-160°C, 12-18 menit'],
  ['Pizza', '220-250°C, 10-15 menit']
]
const SIMPAN = [
  ['Nasi matang (kulkas)', '3-4 hari dalam wadah tertutup'],
  ['Daging mentah (kulkas)', '1-2 hari'],
  ['Daging mentah (freezer)', '3-6 bulan'],
  ['Sayur segar (kulkas)', '3-7 hari'],
  ['Telur (kulkas)', '3-5 minggu'],
  ['Susu UHT dibuka (kulkas)', '3-5 hari'],
  ['Sambal (kulkas)', '1-2 minggu']
]
const PASANGAN = [
  ['Tomat', 'Kemangi, bawang putih, keju mozzarella'],
  ['Ayam', 'Lemon, rosemary, bawang putih'],
  ['Ikan', 'Jeruk nipis, jahe, cabai'],
  ['Cokelat', 'Kopi, kacang, garam laut'],
  ['Kopi', 'Cokelat, kayu manis, susu'],
  ['Nasi goreng', 'Telur, kerupuk, acar']
]
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const args = text ? text.split(/\s+/) : []
  const sub = (args[0] || '').toLowerCase()
  const rest = args.slice(1).join(' ').trim()
  try {
    if (!sub || sub === 'help' || sub === 'menu') {
      return m.reply(`🍳 *DI BALIK DAPUR*\n\n${p}dibalikdapur tips — tips memasak\n${p}dibalikdapur konversi — konversi takaran\n${p}dibalikdapur sub <bahan> — cari pengganti bahan\n${p}dibalikdapur suhu — suhu oven\n${p}dibalikdapur simpan — panduan penyimpanan\n${p}dibalikdapur pasangan <bahan> — bahan yang cocok\n${p}dibalikdapur scan <barcode> — info produk (OpenFoodFacts)\n${p}dibalikdapur daftar — semua perintah`)
    }
    if (sub === 'tips' || sub === 'tip') return m.reply(`💡 *TIPS DAPUR*\n\n${TIPS.map((t, i) => `${i + 1}. ${t}`).join('\n')}`)
    if (sub === 'konversi' || sub === 'convert') return m.reply(`📏 *KONVERSI TAKARAN*\n\n${KONVERSI.map(([a, b]) => `• ${a} = ${b}`).join('\n')}`)
    if (sub === 'sub' || sub === 'substitusi') {
      if (!rest) return m.reply(`Bahan yang bisa dicari penggantinya:\n${SUBSTITUSI.map(([a]) => `• ${a}`).join('\n')}\n\nContoh: ${p}dibalikdapur sub telur`)
      const hit = SUBSTITUSI.find(([a]) => a.toLowerCase().includes(rest.toLowerCase()))
      if (!hit) return m.reply(`Substitusi untuk "${rest}" tidak ditemukan.\n\nKetik \`${p}dapur sub\` untuk lihat daftar bahan.`)
      return m.reply(`🔄 *Pengganti ${hit[0]}:*\n${hit[1]}`)
    }
    if (sub === 'suhu' || sub === 'termometer') {
      if (!rest) return m.reply(`🌡️ *SUHU OVEN*\n\n${SUHU.map(([a, b]) => `• ${a}: ${b}`).join('\n')}`)
      const hit = SUHU.find(([a]) => a.toLowerCase().includes(rest.toLowerCase()))
      if (!hit) return m.reply(`Suhu untuk "${rest}" tidak ditemukan.\n\nKetik \`${p}dapur suhu\` untuk lihat daftar.`)
      return m.reply(`🌡️ *${hit[0]}:* ${hit[1]}`)
    }
    if (sub === 'simpan' || sub === 'penyimpanan' || sub === 'storage') {
      if (!rest) return m.reply(`🧊 *PANDUAN PENYIMPANAN*\n\n${SIMPAN.map(([a, b]) => `• ${a}: ${b}`).join('\n')}`)
      const hit = SIMPAN.find(([a]) => a.toLowerCase().includes(rest.toLowerCase()))
      if (!hit) return m.reply(`Panduan penyimpanan untuk "${rest}" tidak ditemukan.\n\nKetik \`${p}dapur simpan\` untuk lihat daftar.`)
      return m.reply(`🧊 *${hit[0]}:* ${hit[1]}`)
    }
    if (sub === 'pasangan' || sub === 'pairing' || sub === 'cocok') {
      if (!rest) return m.reply(`🤝 *PASANGAN BAHAN*\n\n${PASANGAN.map(([a, b]) => `• ${a}: ${b}`).join('\n')}`)
      const hit = PASANGAN.find(([a]) => a.toLowerCase().includes(rest.toLowerCase()))
      if (!hit) return m.reply(`Pasangan untuk "${rest}" tidak ditemukan.\n\nKetik \`${p}dapur pasangan\` untuk lihat daftar bahan.`)
      return m.reply(`🤝 *${hit[0]} cocok dengan:*\n${hit[1]}`)
    }
    if (sub === 'scan' || sub === 'barcode' || sub === 'cekproduk') {
      const code = rest.replace(/\D/g, '')
      if (!code) return m.reply(`Format: ${p}dibalikdapur scan <barcode>\nContoh: ${p}dibalikdapur scan 3017620422003`)
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`, { signal: AbortSignal.timeout(15000) })
      if (!res.ok) return m.reply('Gagal menghubungi OpenFoodFacts.')
      const data = await res.json()
      if (!data || data.status !== 1 || !data.product) return m.reply(`Produk dengan barcode ${code} tidak ditemukan.`)
      const pr = data.product
      const lines = [
        `🔍 *${pr.product_name || 'Produk tanpa nama'}*`,
        '',
        `Merek: ${pr.brands || '-'}`,
        `Barcode: ${code}`,
        `Nutri-Score: ${(pr.nutriscore_grade || '-').toUpperCase()}`,
        `Kategori: ${pr.categories || '-'}`,
        `Bahan: ${((pr.ingredients_text || '-').slice(0, 200))}`
      ]
      return m.reply(lines.join('\n'))
    }
    if (sub === 'daftar' || sub === 'list') {
      return m.reply(`🍳 *DAFTAR PERINTAH DAPUR*\n\ntips · konversi · sub · suhu · simpan · pasangan · scan\n\nContoh: ${p}dibalikdapur tips`)
    }
    return m.reply(`Subkomandan tidak dikenal: "${sub}"\n\nKetik \`${p}dibalikdapur\` untuk lihat daftar perintah.`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'dibalikdapur',
  alias: [, 'dib'],
  category: 'rpg',
  description: 'dibalikdapur — panduan dapur + scan produk (OpenFoodFacts)',
  usage: 'dibalikdapur — panduan dapur + scan produk (OpenFoodFacts)',
  isOwner: false
}


handler.command = ["dibalikdapur", "dib"]
handler.help = ['dibalikdapur — panduan dapur + scan produk (OpenFoodFacts)']
handler.tags = ['rpg']

module.exports = handler