// Adaptasi Stage 8 Batch A dari HITOSHIMD-V4 plugins/economy/ekonomi.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// .ekonomi / .eco / .menuekonomi — menu daftar command ekonomi target.
// Perubahan dari sumber:
// - Command eco/ekonomi/menuekonomi BEBAS (grep segar): plugins/owner/ekonomi.js
//   target memakai addmoney/delmoney/addbank/delbank/resetsaldo, BUKAN 'ekonomi'
//   — dugaan bentrok di tugas tidak terbukti.
// - Isi menu DITULIS ULANG agar akurat dengan command yang benar-benar ada di
//   target: .beli/.jual/.toko versi HITOSHIMD TIDAK dipasang (toko.js di-SKIP:
//   beli/jual/sell bentrok dengan .shop RPG + .buy limit); yang dicantumkan
//   adalah .shop (beli/jual item RPG), .deposit/.tarik, .transfer/.tf/.kirim/
//   .kirimsaldo, .kaya, .mutasi, .daily/.weekly/.monthly, .kerja, .saldo/.dompet.
// - Reply sumber (helper Reply shorekeeper) diganti m.reply target.
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'

let handler = async (m, { usedPrefix }) => {
  const p = usedPrefix || '.'
  const text =
    `\`⌜ 💰 Sistem Ekonomi ⌟\`\n\n` +
    `> ◦ ${p}saldo — cek saldo cash & bank\n` +
    `> ◦ ${p}dompet — cek dompet\n` +
    `> ◦ ${p}bank — info bank & log\n` +
    `> ◦ ${p}daily — klaim bonus harian\n` +
    `> ◦ ${p}weekly — klaim bonus mingguan\n` +
    `> ◦ ${p}monthly — klaim bonus bulanan\n` +
    `> ◦ ${p}kerja — kerja buat dapat cash\n` +
    `> ◦ ${p}deposit <jumlah> — simpan cash ke bank (alias: ${p}tabung)\n` +
    `> ◦ ${p}tarik <jumlah> — ambil saldo dari bank\n` +
    `> ◦ ${p}transfer <type> <jumlah> <@tag> — kirim item/money (RPG)\n` +
    `> ◦ ${p}tf <@tag> <jumlah> — kirim money cepat\n` +
    `> ◦ ${p}kirim <@tag> <jumlah> — kirim money + riwayat/top\n` +
    `> ◦ ${p}kirimsaldo <@tag> <jumlah> — kirim money sederhana\n` +
    `> ◦ ${p}shop — toko item RPG (beli/jual di dalam)\n` +
    `> ◦ ${p}kaya — leaderboard orang terkaya\n` +
    `> ◦ ${p}mutasi — riwayat transaksi 10 terakhir`
  return m.reply(text)
}

handler.command = /^(ekonomi|eco|menuekonomi|ek|mn)$/i
handler.help = ['ekonomi']
handler.tags = ['ekonomi']

module.exports = handler
