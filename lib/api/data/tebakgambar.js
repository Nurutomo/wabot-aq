/**
 * Bank soal tebak gambar lokal.
 * Disalin dari bank cadangan inline 30 soal di plugins/game/guessimage.js
 * (sumber: src/engine/lumen/json/tebakgambar.json) supaya endpoint lokal
 * /api/kuis/tebakgambar mengembalikan soal yang sama dengan yang dipakai
 * plugin bila API mati. Gambar di-host cademedia.com (publik, tanpa key).
 */

const bank = [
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

/** Ambil satu soal acak dari bank. */
function pick() {
  return bank[Math.floor(Math.random() * bank.length)]
}

module.exports = { bank, pick }
