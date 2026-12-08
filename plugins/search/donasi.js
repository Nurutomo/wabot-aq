// Adaptasi dari xorizn-bot (ISC) src/plugins/info/donasi.js — Stage 7 Batch B (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, reply}, command: ['donasi','support','dukung'])
//   -> kontrak target wabot-aq: (m, { conn, usedPrefix, command }), m.reply.
// - Command 'donasi' TIDAK dipakai: sudah ada di target (plugins/tools/donasi.js,
//   /^dona(te|si)$/i). Plugin ini hanya menyediakan alias 'dukung'/'support'.
// - SEMUA data pemilik sumber dibuang: tidak ada nomor/link donasi sumber.
//   Isi diganti data target: owner (global.owner[0]), repo
//   https://github.com/Azaelve/wabot-aq. Tanpa API.
let handler = async (m, { conn, usedPrefix, command }) => {
  const prefix = usedPrefix || '.'
  await m.reply(
    '💝 *DUKUNG BOT INI*\n\n' +
    'Terima kasih sudah memakai bot ini! Dukunganmu membuat server tetap menyala dan fitur terus bertambah.\n\n' +
    '▬ *Kontak owner:* https://wa.me/' + ((global.owner && global.owner[0]) || '') + '\n' +
    '▬ *Repo:* https://github.com/Azaelve/wabot-aq\n\n' +
    '_Bisa juga dengan membagikan bot ke teman-temanmu 🙌_'
  )
}

handler.help = ['dukung', 'support']
handler.tags = ['info']
handler.command = /^(dukung|support|sup)$/i

module.exports = handler
