// Adaptasi dari xorizn-bot src/plugins/fun/fortune.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; pick/rand dari lib/fx diganti lokal.
// PENTING: alias sumber 'fortune' TIDAK dipasang — sudah dipakai sebagai alias plugin asing
// richbot yang aktif (plugins-foreign/richbot/plugins/cek/cekrezeki.js: alias ['rezeki','fortune']).
// Command yang dipasang: nasib + fortunecookie. Data pesan & warna hoki verbatim.
const F = [
  'Seseorang akan membantumu dengan cara yang tak kamu duga.', 'Kerja kerasmu hari ini adalah investasi untuk esok.',
  'Jangan takut mencoba hal baru; kesempatan menyukai orang yang berani.', 'Kabar baik akan segera datang lewat pesan singkat.',
  'Senyum yang kamu bagikan akan kembali berlipat.', 'Sabar. Hal terbaik sedang dipersiapkan untukmu.',
  'Hari ini cocok untuk menyelesaikan yang tertunda.', 'Teman lama akan menghubungimu kembali.',
  'Rezeki kecil hari ini, tapi cukup untuk traktir diri sendiri.', 'Jangan lupa istirahat, tubuhmu juga butuh dihargai.'
]
const COLORS = ['Merah 🔴', 'Biru 🔵', 'Hijau 🟢', 'Kuning 🟡', 'Ungu 🟣', 'Oranye 🟠', 'Putih ⚪', 'Hitam ⚫']

let handler = async (m) => {
  m.reply(`🥠 *FORTUNE COOKIE*\n\n_"${pickRandom(F)}"_\n\n▬ *Angka Hoki:* ${[rand(1, 99), rand(1, 99), rand(1, 99)].join(' • ')}\n▬ *Warna Hoki:* ${pickRandom(COLORS)}\n▬ *Jam Hoki:* ${String(rand(0, 23)).padStart(2, '0')}:${String(rand(0, 59)).padStart(2, '0')}`)
}
handler.help = ['nasib', 'fortunecookie']
handler.tags = ['fun']
handler.command = /^(nasib|fortunecookie|for)$/i

module.exports = handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}
function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
