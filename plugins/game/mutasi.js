// Adaptasi Stage 8 Batch A dari HITOSHIMD-V4 plugins/economy/riwayat.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// .mutasi — riwayat transaksi ekonomi (10 terakhir).
// Perubahan dari sumber:
// - require ../../library/ekonomi (store JSON terpisah, field transaksi)
//   DIBUANG; dibaca dari global.db.data.users target (field user.transaksi,
//   ditulis lib/ekonomi.js + plugins/game/kirim.js).
// - Command 'riwayat' DIBUANG: sudah dipakai plugins/search/topcmd.js
//   (riwayat pemakaian command). Dipasang: mutasi | transaction | history.
// - Tambahan: bila ada, riwayat transfer .kirim (user.riwayatTransfer) juga
//   ditampilkan di bagian kedua.
// - CATATAN: .deposit/.tarik target (plugins/game/deposit.js, withdraw.js)
//   TIDAK menulis user.transaksi, jadi transaksi bank lama tidak muncul di sini;
//   yang tercatat adalah transfer (.kirim/.kirimsaldo) dan transaksi ekonomi
//   lain yang memakai lib/ekonomi.js. Riwayat bank terpisah tetap ada di
//   .bank log (plugins/game/bank.js).
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'

let handler = async (m) => {
  const u = global.db.data.users[m.sender]
  if (!u) return m.reply('❌ Data user tidak ditemukan!')
  const list = (u.transaksi || []).slice(0, 10)
  const rwt = (u.riwayatTransfer || []).slice(0, 5)

  if (!list.length && !rwt.length) {
    return m.reply(`\`⌜ 🧾 Riwayat ⌟\`\n> ◦ Belum ada transaksi tercatat.`)
  }

  let out = `\`⌜ 🧾 Riwayat Transaksi ⌟\``
  if (list.length) {
    const rows = list.map((t) => {
      const d = new Date(t.waktu)
      const jam = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      return `> ◦ [${jam}] ${t.teks}`
    }).join('\n')
    out += `\n\n${rows}`
  }
  if (rwt.length) {
    const fmt = (n) => Number(n || 0).toLocaleString('id-ID')
    const rows = rwt.map((r, i) =>
      `> ◦ ${i + 1}. ${r.tipe === 'masuk' ? '📥 Masuk' : '📤 Keluar'} Rp${fmt(r.nominal)} — ${r.tipe === 'masuk' ? 'dari' : 'ke'} ${r.nama} (${r.waktu})`
    ).join('\n')
    out += `\n\n*Transfer (.kirim):*\n${rows}`
  }
  return m.reply(out)
}

handler.command = /^(mutasi|transaction|history|tra|hi)$/i
handler.help = ['mutasi']
handler.tags = ['ekonomi']

module.exports = handler
