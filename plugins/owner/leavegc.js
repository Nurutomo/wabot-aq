// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 11 Batch C (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later)
// untuk wabot-aq (Baileys 7 + lowdb target). Sumber: plugins/owner/leavegc.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.rowner = true
// ditegakkan dispatcher lewat lib/permission.js (checkAccess).
// Patch lokal: conn.groupLeave tidak ada di LegacyClient (lib/wa/legacy.js,
// temuan Stage 5 §4) -> pakai socket Baileys mentah (conn.sock || conn),
// pola Stage 9. groupLeave terverifikasi ada di Baileys 7.0.0-rc14
// (node_modules/baileys/lib/Socket/groups.js).
// PERHATIAN: perintah ini benar-benar mengeluarkan bot dari grup.
let handler = async (m, { conn, args, command }) => {
  let group = m.chat
  await m.reply('Sayonara , , ! (≧ω≦)ゞ')
  const raw = (conn && conn.sock) || conn
  await raw.groupLeave(group)
}
handler.help = ['leavegc', 'out']
handler.tags = ['owner']
handler.command = /^(out)$/i

handler.rowner = true

module.exports = handler