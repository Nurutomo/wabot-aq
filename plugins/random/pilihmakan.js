// Adaptasi dari xorizn-bot src/plugins/fun/pilihmakan.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; pick/shuffle dari lib/fx diganti lokal.
// Data makanan/minuman verbatim.
const FOOD = { berat: ['Nasi Padang', 'Nasi Goreng Spesial', 'Ayam Geprek', 'Rawon', 'Soto Ayam', 'Gado-gado', 'Bakso Urat', 'Mie Ayam', 'Nasi Uduk', 'Sate Ayam', 'Pecel Lele', 'Rendang', 'Nasi Liwet', 'Gudeg', 'Coto Makassar'], ringan: ['Roti Bakar', 'Batagor', 'Siomay', 'Martabak Mini', 'Pisang Goreng', 'Bubur Ayam', 'Lontong Sayur', 'Cilok', 'Kentang Goreng', 'Dimsum'], minum: ['Es Teh Manis', 'Kopi Susu', 'Boba', 'Es Jeruk', 'Matcha Latte', 'Wedang Jahe', 'Es Campur', 'Jus Alpukat', 'Teh Tarik', 'Coklat Panas'] }

let handler = async (m, { args }) => {
  const k = (args[0] || '').toLowerCase()
  const main = FOOD[k] ? pickRandom(FOOD[k]) : pickRandom(FOOD.berat)
  const alt = shuffle([...FOOD.berat, ...FOOD.ringan]).filter((x) => x !== main).slice(0, 2)
  m.reply(`🍽️ *MAKAN APA HARI INI?*\n\n🎯 *${main}*\n🥤 Minumnya: *${pickRandom(FOOD.minum)}*\n\nCadangan: ${alt.join(' / ')}\n_Kategori: berat, ringan, minum_`)
}
handler.help = ['pilihmakan [berat|ringan|minum]', 'makanapa', 'laper']
handler.tags = ['fun']
handler.command = /^(pilihmakan|makanapa|laper|pil|mkn)$/i

module.exports = handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
