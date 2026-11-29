'use strict'
/**
 * Tampilkan rules/aturan grup (custom bila sudah di-set, kalau tidak default).
 * Diadaptasi dari xorizn-bot (ISC)
 * src/engine/nimbus/plugins/group/rulesgrup.js
 * — Stage 9 Batch C (G060), 2026-11-29.
 *
 * Perubahan dari sumber: `getDatabase()`/`getAssetBuffer()` xorizn diganti
 * `global.db.data.chats[].groupRules` (lowdb target; pasangan
 * setrulesgrup.js / resetrulesgrup.js); gambar aset xorizn tidak dibawa
 * (teks saja). Teks DEFAULT_GROUP_RULES verbatim dari sumber.
 */
const DEFAULT_GROUP_RULES = `📜 *ATURAN GRUP*

Selamat datang di grup ini! Supaya suasana tetap nyaman dan kondusif untuk semua anggota, harap patuhi aturan-aturan berikut ini ya.

🔹 *ETIKA BERKOMUNIKASI*

- Gunakan *bahasa yang sopan* dan saling menghargai satu sama lain. Tidak ada toleransi untuk kata-kata kasar atau ujaran kebencian.
- Dilarang melakukan *spam* pesan berulang-ulang, termasuk spam sticker, gambar, dan voice note secara berlebihan.
- Dilarang menyebarkan *konten SARA, pornografi, dan kekerasan* dalam bentuk apapun.
- Jangan *menghina, membully, atau mempermalukan* anggota grup lainnya.

🔹 *KONTEN DAN LINK*

- Dilarang *promosi* produk, jasa, atau akun media sosial tanpa izin admin grup.
- Dilarang *menyebarkan link* apapun tanpa persetujuan admin, termasuk link grup WhatsApp lain.
- Dilarang menyebarkan *berita hoax* atau informasi yang belum terverifikasi kebenarannya.
- Dilarang mengirim *dokumen atau file mencurigakan* yang berpotensi mengandung virus.

🔹 *PENGGUNAAN BOT*

- Gunakan command bot *secukupnya*, jangan spam command berulang-ulang.
- *Patuhi instruksi admin* grup kapan saja. Keputusan admin adalah final.
- Jika ada masalah, sampaikan dengan baik-baik ke admin, bukan di grup.

🔹 *KONSEKUENSI*

- Pelanggaran ringan mendapat *peringatan (warning)* dari admin
- Pelanggaran berat atau berulang akan di-*kick* dari grup
- Admin berhak mengeluarkan member kapan saja tanpa pemberitahuan

_Dengan bergabung di grup ini, kamu dianggap sudah menyetujui semua aturan di atas._`

let handler = async (m) => {
  const chat = (global.db.data.chats && global.db.data.chats[m.chat]) || {}
  const rulesText = chat.groupRules || DEFAULT_GROUP_RULES
  return m.reply(rulesText)
}
handler.help = ['rulesgrup', 'grouprules', 'aturangrup', 'grules']
handler.tags = ['group']
handler.command = /^(rulesgrup|grouprules|aturangrup|grules|ru|grou|at)$/i
handler.group = true
handler.cooldown = 10000

module.exports = handler
