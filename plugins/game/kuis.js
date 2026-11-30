// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/kuis.js
// Perubahan: Mesin tombol lib/quizgame.js + lib/interactive.js + lib/richgame.js sumber tidak ada di target; kuis diubah ke teks (jawab .kuis jawab <A-D> atau .kuis <A-D>). Bank soal disalin dari src/lib/quizdata.js sumber.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function parseAmount(raw, all) {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  if (s === 'all' || s === 'semua') return all
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}
function duration(ms) {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const d = s % 60
  return [h && `${h} jam`, m && `${m} menit`, (d || (!h && !m)) && `${d} detik`].filter(Boolean).join(' ')
}

const QUESTIONS = [
  ['Apa ibu kota Australia?', 'Canberra', ['Sydney', 'Melbourne', 'Perth']],
  ['Planet yang paling dekat dengan Matahari adalah...', 'Merkurius', ['Venus', 'Mars', 'Bumi']],
  ['Hewan darat terbesar di dunia adalah...', 'Gajah afrika', ['Jerapah', 'Badak', 'Kuda nil']],
  ['Indonesia memproklamasikan kemerdekaan pada tahun...', '1945', ['1942', '1949', '1950']],
  ['Siapa presiden pertama Republik Indonesia?', 'Soekarno', ['Soeharto', 'B.J. Habibie', 'Abdurrahman Wahid']],
  ['Lambang unsur kimia untuk emas adalah...', 'Au', ['Ag', 'Fe', 'Go']],
  ['Gunung tertinggi di dunia adalah...', 'Everest', ['K2', 'Kilimanjaro', 'Elbrus']],
  ['Benua terluas di dunia adalah...', 'Asia', ['Afrika', 'Amerika Utara', 'Eropa']],
  ['Samudra terluas di dunia adalah...', 'Pasifik', ['Atlantik', 'Hindia', 'Arktik']],
  ['Apa ibu kota Jepang?', 'Tokyo', ['Osaka', 'Kyoto', 'Seoul']],
  ['Apa ibu kota Korea Selatan?', 'Seoul', ['Busan', 'Pyongyang', 'Tokyo']],
  ['Apa ibu kota Thailand?', 'Bangkok', ['Hanoi', 'Manila', 'Phnom Penh']],
  ['Apa ibu kota Malaysia?', 'Kuala Lumpur', ['Johor Bahru', 'Penang', 'Kuching']],
  ['Siapa pencipta lagu Indonesia Raya?', 'W.R. Supratman', ['Ismail Marzuki', 'C. Simanjuntak', 'Kusbini']],
  ['Candi Buddha terbesar di dunia adalah...', 'Borobudur', ['Prambanan', 'Sewu', 'Mendut']],
  ['Zat hijau daun disebut...', 'Klorofil', ['Hemoglobin', 'Melanin', 'Keratin']],
  ['Gas yang dibutuhkan manusia untuk bernapas adalah...', 'Oksigen', ['Nitrogen', 'Karbon dioksida', 'Hidrogen']],
  ['Planet yang terkenal dengan cincinnya adalah...', 'Saturnus', ['Mars', 'Merkurius', 'Venus']],
  ['Berapa pemain dalam satu tim sepak bola yang berada di lapangan?', '11', ['9', '10', '12']],
  ['Siapa juara Piala Dunia FIFA 2022?', 'Argentina', ['Prancis', 'Kroasia', 'Maroko']],
  ['Siapa pelukis Mona Lisa?', 'Leonardo da Vinci', ['Michelangelo', 'Pablo Picasso', 'Vincent van Gogh']],
  ['Bahasa resmi negara Brasil adalah...', 'Portugis', ['Spanyol', 'Inggris', 'Prancis']],
  ['Mata uang negara Jepang adalah...', 'Yen', ['Won', 'Yuan', 'Ringgit']],
  ['Air mendidih pada suhu berapa derajat Celsius (tekanan normal)?', '100', ['90', '110', '120']],
  ['Rumus kimia air adalah...', 'H2O', ['CO2', 'O2', 'NaCl']],
  ['Organ yang memompa darah ke seluruh tubuh adalah...', 'Jantung', ['Paru-paru', 'Hati', 'Ginjal']],
  ['Mamalia yang dapat terbang adalah...', 'Kelelawar', ['Burung hantu', 'Tupai terbang', 'Elang']],
  ['Danau Toba terletak di provinsi...', 'Sumatera Utara', ['Sumatera Barat', 'Aceh', 'Riau']],
  ['Tari Reog berasal dari daerah...', 'Ponorogo', ['Banyuwangi', 'Cirebon', 'Surakarta']],
  ['Alat musik angklung berasal dari daerah...', 'Jawa Barat', ['Jawa Timur', 'Bali', 'Sumatera Barat']],
  ['Pahlawan perempuan asal Aceh yang melawan Belanda adalah...', 'Cut Nyak Dhien', ['R.A. Kartini', 'Dewi Sartika', 'Martha Christina Tiahahu']],
  ['Mesir terletak di benua...', 'Afrika', ['Asia', 'Eropa', 'Amerika']],
  ['Pelangi memiliki berapa warna?', '7', ['5', '6', '8']],
  ['Hewan darat tercepat di dunia adalah...', 'Cheetah', ['Singa', 'Kuda', 'Harimau']],
  ['Planet yang dijuluki planet merah adalah...', 'Mars', ['Venus', 'Jupiter', 'Saturnus']],
  ['Organ terbesar pada tubuh manusia adalah...', 'Kulit', ['Hati', 'Usus', 'Paru-paru']],
  ['Siapa yang mengemukakan teori relativitas?', 'Albert Einstein', ['Isaac Newton', 'Nikola Tesla', 'Galileo Galilei']],
  ['Apa ibu kota Filipina?', 'Manila', ['Cebu', 'Jakarta', 'Davao']],
  ['Apa ibu kota Vietnam?', 'Hanoi', ['Ho Chi Minh', 'Bangkok', 'Vientiane']],
  ['Lambang negara Indonesia adalah...', 'Garuda Pancasila', ['Elang Jawa', 'Banteng', 'Bintang Emas']],
  ['Singkatan HTML adalah...', 'HyperText Markup Language', ['High Text Machine Language', 'Hyper Tool Multi Language', 'Home Text Markup Level']],
  ['Siapa pendiri Microsoft bersama Paul Allen?', 'Bill Gates', ['Steve Jobs', 'Mark Zuckerberg', 'Elon Musk']],
  ['Singkatan CPU adalah...', 'Central Processing Unit', ['Computer Power Unit', 'Central Program Utility', 'Core Processing Utility']],
  ['Satuan gaya dalam sistem SI adalah...', 'Newton', ['Joule', 'Watt', 'Pascal']],
  ['Gas yang paling banyak di atmosfer Bumi adalah...', 'Nitrogen', ['Oksigen', 'Karbon dioksida', 'Argon']],
  ['Ibu kota provinsi Jawa Timur adalah...', 'Surabaya', ['Malang', 'Semarang', 'Bandung']],
  ['Sumpah Pemuda diikrarkan pada tahun...', '1928', ['1908', '1945', '1950']],
  ['Konferensi Asia Afrika tahun 1955 diadakan di kota...', 'Bandung', ['Jakarta', 'Yogyakarta', 'Surabaya']],
  ['Candi Borobudur dibangun pada masa dinasti...', 'Syailendra', ['Sanjaya', 'Majapahit', 'Mataram Islam']],
  ['Siapa penulis novel Laskar Pelangi?', 'Andrea Hirata', ['Tere Liye', 'Dee Lestari', 'Habiburrahman El Shirazy']],
  ['Siapa penulis novel Bumi Manusia?', 'Pramoedya Ananta Toer', ['Chairil Anwar', 'Buya Hamka', 'Ahmad Tohari']],
  ['Berapa derajat besar sudut siku-siku?', '90', ['45', '60', '180']],
  ['Perusahaan yang memiliki WhatsApp adalah...', 'Meta', ['Google', 'Microsoft', 'Apple']],
  ['Ibu kota Sumatera Barat adalah...', 'Padang', ['Medan', 'Palembang', 'Pekanbaru']]
]

const LETTERS = ['A', 'B', 'C', 'D']
const games = new Map() // chat -> { q, correct, endsAt, timer, locked:Set }
function shuffleOptions(correct, wrong) {
  const options = [...wrong, correct].sort(() => Math.random() - 0.5)
  return { text: '', options, correct: options.indexOf(correct) }
}
function randomQuestion() {
  const [q, answer, wrong] = QUESTIONS[rand(0, QUESTIONS.length - 1)]
  return { text: q, ...shuffleOptions(answer, wrong) }
}
let handler = async (m, { args, usedPrefix }) => {
  const key = m.chat
  let g = games.get(key)
  if (g && Date.now() > g.endsAt) { clearTimeout(g.timer); games.delete(key); g = null }
  const a0 = (args[0] || '').toLowerCase()
  const letter = a0 === 'jawab' ? (args[1] || '').toUpperCase() : a0.toUpperCase()
  if (g && LETTERS.includes(letter)) {
    const idx = LETTERS.indexOf(letter)
    const who = String(m.sender).split('@')[0]
    if (g.locked.has(who)) return m.reply('Kamu sudah menjawab salah di soal ini. Tunggu soal berikutnya.')
    if (idx === g.q.correct) {
      clearTimeout(g.timer)
      games.delete(key)
      const u = global.db.data.users[m.sender]
      u.money += 10000; u.exp += 200
      return m.reply(`✅ *BENAR!* @${who} menjawab *${LETTERS[g.q.correct]}. ${g.q.options[g.q.correct]}*\n🎁 +${rp(10000)}  •  Money: ${rp(u.money)}\n\nMau lanjut? Ketik ${usedPrefix}kuis`, m.chat, { mentions: [m.sender] })
    }
    g.locked.add(who)
    if (!m.isGroup) {
      clearTimeout(g.timer)
      games.delete(key)
      return m.reply(`❌ *SALAH!*\nJawaban yang benar: *${LETTERS[g.q.correct]}. ${g.q.options[g.q.correct]}*\n\nCoba lagi: ${usedPrefix}kuis`)
    }
    return m.reply(`❌ @${who} salah. Yang lain masih bisa menjawab!`, m.chat, { mentions: [m.sender] })
  }
  if (g) return m.reply('Masih ada soal yang berjalan. Jawab dulu dengan `.kuis jawab <huruf>` atau `.kuis <huruf>`.')
  const q = { ...randomQuestion(), reward: 10000, ttl: 30 }
  const gg = {
    q, locked: new Set(), endsAt: Date.now() + q.ttl * 1000,
    timer: setTimeout(() => {
      if (games.get(key) !== gg) return
      games.delete(key)
      m.reply(`⏰ *WAKTU HABIS!*\nJawaban yang benar: *${LETTERS[q.correct]}. ${q.options[q.correct]}*`).catch(() => {})
    }, q.ttl * 1000)
  }
  if (gg.timer.unref) gg.timer.unref()
  games.set(key, gg)
  const body = [
    '🧠 *KUIS PENGETAHUAN UMUM*', '', q.text, '',
    ...q.options.map((o, i) => `${LETTERS[i]}. ${o}`), '',
    `⏱️ ${q.ttl} detik  •  🎁 ${rp(q.reward)}`,
    `Jawab: ${usedPrefix}kuis jawab B`
  ].join('\n')
  await m.reply(body)
}
handler.help = ['kuis']
handler.tags = ['game']
handler.command = /^(kuis|quiz)$/i
module.exports = handler
