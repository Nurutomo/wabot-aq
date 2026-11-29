// Diadaptasi dari games-wabot (GPL-3.0-or-later) plugins/restart.js — Stage 5 Batch A, 2026-11-29.
// Perubahan: global.DATABASE.save() (tidak ada di target) diganti global.db.write();
// process.send('reset') dipertahankan — index.js target menangani pesan 'reset'
// dengan kill + start ulang main.js (child IPC). Tanpa IPC (bot jalan langsung
// via `node main.js`) perintah ditolak dengan pesan jelas; TIDAK memakai
// process.exit diam-diam. Hanya dari koneksi bot utama (bukan jadibot).
// Owner-only (rowner). Risiko: restart memutus semua sesi jadibot sementara.
let handler = async (m, { conn }) => {
  if (global.conn && global.conn.user && conn && conn.user &&
      global.conn.user.jid !== conn.user.jid) {
    throw 'Perintah ini hanya bisa dari bot utama, bukan dari jadibot.'
  }
  if (!process.send) {
    throw 'Restart lewat chat butuh proses parent (index.js).\nJalankan bot lewat `node index.js`, atau restart service: `systemctl restart wabot`.'
  }
  await m.reply('Sedang mereset bot...\nMohon tunggu sekitar 1 menit')
  try { if (global.db && global.db.write) await global.db.write() } catch {}
  process.send('reset')
}
handler.help = ['restart']
handler.tags = ['owner']
handler.command = /^restart$|^rstr$/i
handler.rowner = true

module.exports = handler
