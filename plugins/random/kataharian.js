// Adaptasi dari xorizn-bot src/plugins/fun/kataharian.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn ({name, command, run}) -> handler wabot-aq; dayRand dari
// lib/fx diganti hash FNV-1a per tanggal WIB (lokal, tanpa dep baru). Data kata & kutipan verbatim.
const W = [['Serendipitas', 'Keberuntungan menemukan hal berharga secara tak sengaja'], ['Nirwana', 'Keadaan bahagia yang sempurna'], ['Senandika', 'Percakapan dengan diri sendiri'], ['Rekah', 'Terbuka atau mekar'], ['Gegas', 'Cepat; terburu-buru'], ['Kala', 'Waktu; masa'], ['Sukma', 'Jiwa; roh'], ['Merdeka', 'Bebas dari penjajahan atau kekangan'], ['Anugerah', 'Pemberian dari yang Mahakuasa'], ['Tabah', 'Tetap kuat menghadapi cobaan'], ['Pelita', 'Lampu kecil; penerang'], ['Sanubari', 'Hati nurani; batin'], ['Elok', 'Indah; cantik'], ['Gigih', 'Tekun dan keras hati'], ['Lestari', 'Tetap tidak berubah; kekal']]
const Q = ['"Mulailah dari mana kau berdiri, gunakan yang kau miliki, lakukan yang kau bisa." — Arthur Ashe', '"Kegagalan hanyalah kesempatan untuk memulai lagi dengan lebih cerdas." — Henry Ford', '"Orang yang berhenti belajar adalah orang yang sudah tua." — Henry Ford', '"Jangan menunggu. Waktu takkan pernah tepat." — Napoleon Hill', '"Hidup itu 10% apa yang terjadi padamu dan 90% bagaimana kamu meresponsnya." — Charles Swindoll', '"Satu-satunya cara melakukan pekerjaan hebat adalah mencintai pekerjaanmu." — Steve Jobs']

function hash(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const dayPick = (key, arr) => arr[hash(key + '|' + today()) % arr.length]

let handler = async (m) => {
  const [w, d] = dayPick('kata', W)
  m.reply(`📖 *KATA HARI INI*\n\n✨ *${w}*\n_${d}_\n\n💬 *Kutipan harian*\n${dayPick('quote', Q)}`)
}
handler.help = ['kataharian', 'katabaru', 'quotehariini']
handler.tags = ['fun']
handler.command = /^(kataharian|katabaru|quotehariini|kat|kata|quo)$/i

module.exports = handler
