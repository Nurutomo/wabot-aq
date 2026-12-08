// Diadaptasi dari xorizn-bot src/plugins/fun/tantanganharian.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper dayRand/seeded di-inline (lib/fx sumber,
// tantangan deterministik per hari, zona Asia/Jakarta); bank tantangan (14) dibawa verbatim.
// PERBAIKAN KECIL: sumber memanggil dayRand 3x (nilainya sama karena seed sama) — di sini dihitung
// sekali lalu dipakai ulang; bonus = tantangan geser 5. Referensi `.habit` di pesan sumber DIBUANG
// karena plugin habit TIDAK ADA di target (grep plugins/ kosong) — diganti ajakan umum.
// Command dipertahankan: tantanganharian, challenge, tantangan1.
function seeded(seed) {
  let h = 2166136261
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}
const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const dayRand = (key, min = 0, max = 100) => Math.floor(seeded(`${key}|${todayStr()}`)() * (max - min + 1)) + min
const C = ['Minum 8 gelas air putih 💧', 'Jalan kaki 15 menit 🚶', 'Rapikan satu sudut kamar 🧹', 'Kirim pesan terima kasih ke seseorang 💌', 'Tidak main medsos selama 1 jam 📵', 'Baca 10 halaman buku 📚', 'Belajar 3 kata bahasa baru 🌐', 'Peregangan 5 menit 🧘', 'Tulis 3 hal yang kamu syukuri 🙏', 'Makan satu buah/sayur ekstra 🥗', 'Tidur sebelum jam 22.30 😴', 'Catat semua pengeluaran hari ini 🧾', 'Telepon keluarga 📞', 'Belajar skill baru 15 menit 🎯']

let handler = async (m) => {
  const idx = dayRand('chal', 0, C.length - 1)
  const bonus = C[(idx + 5) % C.length]
  return m.reply(`🎯 *TANTANGAN HARI INI*\n\n${C[idx]}\n\n⭐ *Bonus:* ${bonus}\n\n_Selesaikan tantanganmu hari ini!_`)
}
handler.help = ['tantanganharian', 'challenge']
handler.tags = ['fun']
handler.command = /^(tantanganharian|challenge|tantangan1|tnt|cha|tntn)$/i

module.exports = handler
