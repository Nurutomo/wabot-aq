// Adaptasi dari xorizn-bot (ISC) src/plugins/info/tutorial.js — Stage 7 Batch C (2026-11-29).
// Perubahan BESAR pada isi: FAQ sumber merujuk command yang TIDAK ADA di target
// (allmenu, carifitur, cmd, uimode, setmenu, profile) sehingga TIDAK disalin
// mentah. Semua command di bawah sudah dicek keberadaannya di plugins/ target:
//   menu ✓ (plugins/menu.js), daily ✓ (rpg/daily.js), hourly ✓ (game/hourly.js),
//   weekly ✓ (rpg/weekly.js), work ✓ (rpg/adventure.js), play ✓, tiktok ✓,
//   ig ✓ (downloader/), profile ✓ (rpg/profile.js), leaderboard ✓ (xp/).
// Bagian "Ganti tampilan" (uimode/setmenu, fitur rich-mode xorizn) DIBUANG.
// Tanpa API, tanpa API key.
let handler = async (m, { usedPrefix }) => {
  let p = usedPrefix || '.'
  return m.reply([
    '🎓 *PANDUAN SINGKAT*',
    '',
    '*1. Lihat fitur*',
    `➥ ${p}menu → daftar fitur`,
    `➥ ${p}infobot → info & statistik bot`,
    `➥ ${p}totalfeature → jumlah fitur bot`,
    '',
    '*2. Main & kumpulkan uang*',
    `➥ ${p}daily • ${p}hourly • ${p}weekly • ${p}work`,
    `➥ ${p}profile → level, XP, saldo, limit`,
    `➥ ${p}leaderboard → peringkat XP / limit / level`,
    `➥ ${p}podium → podium level tertinggi`,
    '',
    '*3. Unduh media*',
    `➥ ${p}play <judul> • ${p}tiktok <link> • ${p}ig <link>`,
    '',
    '*4. Cari gambar & preset*',
    `➥ ${p}pindlrich <kata> → cari gambar Pinterest`,
    `➥ ${p}amfind <link tiktok> → cari preset Alight Motion`,
    '',
    '*5. Butuh bantuan?*',
    `➥ ${p}carapakai → panduan ini`,
    `➥ ${p}sourcecode → repo & kontak owner`
  ].join('\n'))
}

handler.help = ['carapakai', 'faq']
handler.tags = ['info']
handler.command = /^(carapakai|faq|cara)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 0
handler.limit = false

module.exports = handler
