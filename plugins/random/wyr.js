// Diadaptasi dari xorizn-bot src/plugins/fun/wyr.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper pick di-inline (lib/fx sumber);
// bank soal WYR (12 pasang) dan NHIE (10) dibawa verbatim. Tanpa API, tanpa dep baru.
// Command dipertahankan: wyr, wouldyourather, pilihsatu, nhie, nevereverhave.
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)] }
const WYR = [
  ['Gak bisa pegang HP seminggu', 'Gak bisa makan enak seminggu'], ['Bisa terbang', 'Bisa menghilang'], ['Selalu telat 10 menit', 'Selalu kecepetan 1 jam'],
  ['Kaya tapi kesepian', 'Biasa aja tapi dikelilingi orang tersayang'], ['Tau kapan meninggal', 'Tau cara meninggal'], ['Wifi lemot selamanya', 'Baterai HP cuma 20% selamanya'],
  ['Hidup di masa lalu', 'Hidup di masa depan'], ['Bisa baca pikiran', 'Bisa melihat masa depan'], ['Makan mie instan terus', 'Makan nasi putih tanpa lauk terus'],
  ['Selalu jujur', 'Selalu bisa berbohong tanpa ketahuan'], ['Libur 3 bulan tanpa uang', 'Kerja terus tapi gaji dobel'], ['Tinggal di pantai', 'Tinggal di gunung']
]
const NHIE = ['Tidur di kelas/kantor', 'Nyontek pas ujian', 'Lupa nama orang yang baru dikenalkan', 'Pura-pura gak lihat chat', 'Salah kirim chat ke orang yang dibicarakan', 'Nangis nonton film animasi', 'Telat bangun pas ada acara penting', 'Stalking mantan', 'Ngegas di jalan raya', 'Ketiduran pas telepon']

let handler = async (m, { command }) => {
  const _ALIASMAP = { 'wou': 'wouldyourather', 'pili': 'pilihsatu', 'ne': 'nevereverhave' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  if (['nhie', 'nevereverhave'].includes(command)) return m.reply(`🙋 *NEVER HAVE I EVER*\n\nAku belum pernah...\n➥ *${pickRandom(NHIE)}*\n\n_Yang pernah, angkat tangan (balas "pernah")!_`)
  const [a, b] = pickRandom(WYR)
  return m.reply(`⚖️ *WOULD YOU RATHER*\n\n🅰️ ${a}\n\n_atau_\n\n🅱️ ${b}\n\n_Balas A atau B dan jelaskan alasannya!_`)
}
handler.help = ['wyr', 'pilihsatu', 'nhie']
handler.tags = ['fun']
handler.command = /^(wyr|wouldyourather|pilihsatu|nhie|nevereverhave|wou|pili|ne)$/i

module.exports = handler
