// ============================================================
//  CONFIG BOT — TEMPLATE PUBLIK
//  ------------------------------------------------------------
//  File ini ADALAH template yang ikut di-commit ke repo.
//  Isi dengan data KAMU sendiri sebelum menjalankan bot:
//
//  1. global.owner  -> nomor WhatsApp KAMU (jadi owner bot)
//  2. global.mods   -> nomor moderator (boleh pakai perintah owner)
//  3. global.staff  -> nomor staff (di bawah owner, di atas mods)
//  4. global.prems  -> nomor user premium (limit unlimited)
//
//  Format nomor: kode negara TANPA tanda +, TANPA spasi/d strip.
//  Contoh nomor Indonesia: 6281234567890  (62 = kode Indonesia,
//  8xxxxxxxxxx = nomor HP tanpa angka 0 di depan).
//
//  JANGAN MENULIS NOMOR ASLI ATAU API KEY ASLI DI REPO PUBLIK.
//  Kalau butuh API key layanan luar, isi di file config lokal kamu
//  saja (file ini di mesin bot), jangan di-commit.
// ============================================================

let fs = require('fs')
let path = require('path')
let chalk = require('chalk')

// NOMOR OWNER — GANTI dengan nomor WhatsApp kamu.
// Nomor ini punya akses penuh ke semua perintah owner.
// Contoh: global.owner = ['6281234567890']
global.owner = ['628xxxxxxxxxx'] // <-- ISI NOMOR KAMU DI SINI

// NOMOR MODERATOR — boleh memakai perintah owner.
// Contoh: global.mods = ['6281234567890', '6289876543210']
global.mods = [] // Want some help?

// NOMOR STAFF — boleh memakai perintah internal
// (di bawah owner, di atas mods).
// Contoh: global.staff = ['6281234567890']
global.staff = [] // Staff: boleh memakai perintah internal (di bawah owner, di atas mods)

// NOMOR PREMIUM — user premium punya limit UNLIMITED (tidak kena limit harian).
// Contoh: global.prems = ['6281234567890']
global.prems = [] // Premium user has unlimited limit

// API lokal pengganti (lihat lib/localapi.js)
// Semua penyedia lama (xteam, zahir, zeks, LeysCoder, nrtm) sudah mati.
global.localAPIPort = +(process.env.LOCAL_API_PORT || 3001)
const localAPI = `http://127.0.0.1:${global.localAPIPort}`

global.APIs = { // API Prefix
  local: localAPI,
  nrtm: localAPI,
  xteam: localAPI,
  zahir: localAPI,
  zeks: localAPI,
  LeysCoder: localAPI,
  pencarikode: localAPI
}
global.APIKeys = { // APIKey Here
  // Key ini HANYA untuk API lokal di mesin sendiri (127.0.0.1),
  // bukan key layanan luar. Boleh diganti, tapi harus sama dengan
  // key yang dipakai server API lokal.
  // Kalau memakai layanan luar, tambahkan key-nya di sini — TAPI
  // jangan commit key asli ke repo publik.
  [localAPI]: 'wabotlocalapikey'
}

// Sticker WM

const file_exif = path.join(__dirname, 'lib/exif.json')
function readExif() {
  let stickerpack = {}
  try {
    stickerpack = JSON.parse(fs.readFileSync(file_exif))
  } catch (e) {
    console.error(e)
  }
  global.packname = stickerpack.spackname || 'I hope you\'re fine'
  global.author = stickerpack.sauthor || 'Nurutomo'
}
readExif()

fs.watchFile(file_exif, () => {
  console.log(chalk.redBright("Update 'exif.json'"))
  readExif()
})


global.multiplier = 69 // The higher, The harder levelup


let file = require.resolve(__filename)
fs.watchFile(file, () => {
  fs.unwatchFile(file)
  console.log(chalk.redBright("Update 'config.js'"))
  delete require.cache[file]
  require(file)
})
