// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/game/tebakgambar.js
// Perubahan: engine aurora tidak ada di target; dipakai pola yang sama dengan plugins/game/tebakgambar.js target (API lokal zahir /api/kuis/tebakgambar via global.API) + answer-handler pola plugins/game/tebakgambar_answer.js (similarity 0.72, 500 XP, 120 detik); sesi di Map modul agar tidak bentrok dengan conn.tebakgambar. CATATAN: endpoint API lokal target /api/kuis/tebakgambar saat ini 503 (tanpa padanan di api.jaky.dev), jadi bila API gagal dipakai bank cadangan inline 30 soal dari src/engine/lumen/json/tebakgambar.json (img + jawaban + deskripsi).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let fetch = require('node-fetch')
let timeout = 120000
let poin = 500
// Sesi disimpan di Map modul (bukan conn.*) supaya tidak bentrok dengan
// plugins/game/tebakgambar.js yang memakai conn.tebakgambar.
// Caption sengaja TIDAK mengandung pola "Ketik ... hint" agar
// plugins/game/tebakgambar_answer.js tidak salah mengira ini soal tebakgambar.
const sessions = new Map() // chat -> { msg, json, poin, timer }
const FALLBACK_BANK = [
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-1.jpg', jawaban: 'TANTANGAN SERU', deskripsi: 'Gambar tang (huruf G dicoret), tangan dan tanda seru (pentung).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-2.jpg', jawaban: 'TENAGA LISTRIK', deskripsi: 'Gambar huruf TE, ular naga dan tegangan listrik (petir).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-3.jpg', jawaban: 'SARUNG BANTAL', deskripsi: 'Gambar sarung dan bantal.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-4.jpg', jawaban: 'ALAS KAKI', deskripsi: 'Gambar huruf A, orang mengelas dan kaki.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-5.jpg', jawaban: 'POTONGAN HARGA', deskripsi: 'Gambar pot bunga, tong, huruf AN, dan harga diskon (bandrol 5$).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-6.jpg', jawaban: 'TUANG AIR', deskripsi: 'Gambar orang tua membawa tongkat, huruf NG, dan tetesan air.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-7.jpg', jawaban: 'JAM TANGAN', deskripsi: 'Gambar jam dinding dan tangan.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-8.jpg', jawaban: 'JAMBU BATU', deskripsi: 'Gambar jam dinding, huruf BU, dan bebatuan.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-9.jpg', jawaban: 'MATI RASA', deskripsi: 'Gambar kuburan/pusara dengan tulisan RIP, dan hewan rusa (huruf U diganti A).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-10.jpg', jawaban: 'UDANG REBUS', deskripsi: 'Gambar udang, huruf RE, dan kendaraan bus.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-11.jpg', jawaban: 'TAHI LALAT', deskripsi: 'Gambar tahu (huruf U diganti I), dan lalat.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-12.jpg', jawaban: 'MINTA UANG', deskripsi: 'Gambar semangkuk mie, huruf N, tas (huruf S dicoret), dan karung tulisan Rp (rupiah).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-13.jpg', jawaban: 'SATU JALAN', deskripsi: 'Gambar dua tusuk sate (huruf E diganti U), dan jalan aspal.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-14.jpg', jawaban: 'OBAT NYAMUK', deskripsi: 'Gambar pil obat dan nyamuk.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-15.jpg', jawaban: 'MARI MAKAN', deskripsi: 'Gambar orang lari (huruf L diganti M), dan orang makan nasi.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-16.jpg', jawaban: 'PISAU TAJAM', deskripsi: 'Gambar pisau, raja (huruf R diganti T), dan huruf M.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-17.jpg', jawaban: 'IGA BAKAR', deskripsi: 'Gambar angka 3 (huruf T dicoret), dan akar (ditambah huruf B).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-18.jpg', jawaban: 'DAUN BAYAM', deskripsi: 'Gambar daun, huruf B, dan ayam.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-19.jpg', jawaban: 'KAMBING GULING', deskripsi: 'Gambar kambing, dan seruling/suling (huruf S diganti G).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-1-nomor-20.jpg', jawaban: 'AKU SAYANG AYAH', deskripsi: 'Gambar saku (huruf S dicoret), wayang (huruf W diganti S), dan ayam (huruf M diganti H).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-1.jpg', jawaban: 'NASIB BURUK', deskripsi: 'Gambar nasi, huruf B, burung (huruf NG dicoret), dan huruf K.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-2.jpg', jawaban: 'RACUN TIKUS', deskripsi: 'Gambar botol beracun (tengkorak) dan tikus.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-3.jpg', jawaban: 'LEBIH BAIK', deskripsi: 'Gambar lebah madu (huruf A diganti I) dan kain batik (huruf T dicoret).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-4.jpg', jawaban: 'BUKU CERITA', deskripsi: 'Gambar buku, buah cherry, dan huruf TA.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-5.jpg', jawaban: 'TANGAN KESEMUTAN', deskripsi: 'Gambar tangan, huruf KE, semut, dan huruf AN.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-6.jpg', jawaban: 'POLISI TIDUR', deskripsi: 'Gambar petugas (polisi) tidur dengan tulisan zzz…' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-7.jpg', jawaban: 'HIDUP SENANG', deskripsi: 'Gambar hidung (huruf NG dicoret), huruf P, dan orang berenang (huruf R diganti S).' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-8.jpg', jawaban: 'SENAM OTAK', deskripsi: 'Gambar huruf S, angka 6, dan otak.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-9.jpg', jawaban: 'TEMPAT MAKAN', deskripsi: 'Gambar huruf T, angka 4, dan orang makan.' },
  { img: 'https://www.cademedia.com/wp-content/uploads/2020/12/tebak-gambar-level-2-nomor-10.jpg', jawaban: 'KUCING BELANG', deskripsi: 'Gambar kucing, bel ditekan, dan uang (huruf U dicoret).' },
]

let handler = async (m, { conn, usedPrefix }) => {
  const id = m.chat
  if (sessions.has(id)) {
    return conn.reply(m.chat, 'Masih ada soal belum terjawab di chat ini', m)
  }
  // API lokal target (/api/kuis/tebakgambar) saat ini 503 — tidak ada padanan di
  // api.jaky.dev (lib/api/routes/jaky.js) — jadi pakai bank cadangan inline bila API gagal.
  let json = null
  try {
    const res = await fetch(global.API('zahir', '/api/kuis/tebakgambar', {}, 'apikey'))
    if (res.status === 200) json = await res.json()
  } catch (e) { /* jatuh ke fallback */ }
  if (!json || !json.result || !json.result.images || !json.result.jawaban) {
    const fb = FALLBACK_BANK[Math.floor(Math.random() * FALLBACK_BANK.length)]
    json = { result: { images: fb.img, jawaban: fb.jawaban, deskripsi: fb.deskripsi } }
  }
  let caption = `🎨 *GUESS IMAGE*\n\nTimeout *${(timeout / 1000).toFixed(0)} detik*\nBonus: ${poin} XP${json.result.deskripsi ? `\n💡 ${json.result.deskripsi}` : ''}\n\n_Reply pesan ini dengan jawabanmu_`.trim()
  let sent
  try {
    sent = await conn.sendFile(m.chat, json.result.images, 'guessimage.jpg', caption, m, false, { thumbnail: Buffer.alloc(0) })
  } catch (e) {
    return m.reply('Gambar soal gagal dikirim, coba lagi nanti.')
  }
  const sess = { msg: sent, json, poin, timer: null }
  sess.timer = setTimeout(() => {
    if (sessions.get(id) !== sess) return
    sessions.delete(id)
    conn.reply(m.chat, `Waktu habis!\nJawabannya adalah *${json.result.jawaban}*`, sess.msg).catch(() => {})
  }, timeout)
  if (sess.timer.unref) sess.timer.unref()
  sessions.set(id, sess)
}

handler.before = async function (m, { match }) {
  const s = sessions.get(m.chat)
  if (!s) return
  if (m.isBaileys) return
  if (match && match[0] && match[0][0]) return
  const text = (m.text || '').trim()
  if (!text) return
  const isReply = m.quoted && (m.quoted.fromMe || m.quoted.isBaileys) && /GUESS IMAGE/i.test(m.quoted.text || '')
  if (!isReply) return
  const json = JSON.parse(JSON.stringify(s.json))
  const similarity = require('similarity')
  const threshold = 0.72
  if (text.toLowerCase() === json.result.jawaban.toLowerCase().trim()) {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    global.db.data.users[m.sender].exp += s.poin
    await m.reply(`*Benar!*\n+${s.poin} XP`)
    return true
  } else if (similarity(text.toLowerCase(), json.result.jawaban.toLowerCase().trim()) >= threshold) {
    await m.reply(`*Dikit Lagi!*`)
  } else {
    await m.reply(`*Salah!*`)
  }
  return true
}

handler.help = ['guessimage']
handler.tags = ['game']
handler.command = /^guessimage$|^gue$/i

module.exports = handler
