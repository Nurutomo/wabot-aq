/**
 * Bank kata kunci lagu untuk tebak lagu.
 * Rute /game/tebaklagu/ mencari tiap kata kunci ini di SoundCloud
 * (scraper lokal yang sudah jalan) dan memakai track pertama sebagai soal.
 * Dipilih lagu-lagu populer Indonesia + internasional yang hampir pasti
 * ada di SoundCloud; judul dibersihkan di route (buang nama artis dan
 * embel-embel "Official Video"/"Lyrics") supaya bisa ditebak.
 */

const QUERIES = [
  // Indonesia
  'Peterpan Semua Tentang Kita',
  'Noah Separuh Aku',
  'Sheila On 7 Dan',
  'Dewa 19 Kangen',
  'Jamrud Surti Tejo',
  'Iwan Fals Ibu',
  'Nadin Amizah Bertaut',
  'Hindia Evaluasi',
  'Tulus Hati Hati di Jalan',
  'Raisa Kali Kedua',
  'Judika Sampai Kau Jadi Milikku',
  'Armada Asal Kau Bahagia',
  'Wali Cari Jodoh',
  'Ungu Demi Waktu',
  'Letto Ruang Rindu',
  'D Masiv Jangan Menyerah',
  'Geisha Lumpuhkan Ingatanku',
  'Vierra Seandainya',
  'The Changcuters I Love U Bibeh',
  'Bondan Ya Sudahlah',
  // Internasional
  'Coldplay Yellow',
  'Ed Sheeran Perfect',
  'Queen Bohemian Rhapsody',
  'The Beatles Hey Jude',
  'Adele Someone Like You',
  'Maroon 5 Sugar',
  'Bruno Mars Just The Way You Are',
  'Imagine Dragons Believer',
  'One Direction What Makes You Beautiful',
  'Taylor Swift Love Story',
]

/** Ambil satu kata kunci acak. */
function pick() {
  return QUERIES[Math.floor(Math.random() * QUERIES.length)]
}

module.exports = { QUERIES, pick }
