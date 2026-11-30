// plugins/owner/safemode.js — Perintah keluar/masuk mode aman (Fitur C2).
//
// Mode aman = bot jalan tanpa plugin owner/exec sampai owner menyetujui.
// Masuk mode aman: otomatis saat integritas plugin gagal (main.js), atau
// manual lewat `.safemode on <alasan>`. Keluar: `.safemode off ya`
// (kata 'ya' adalah konfirmasi eksplisit — tanpa itu hanya menampilkan
// status + cara keluar). Plugin ini satu-satunya plugin owner yang TIDAK
// diblokir saat mode aman aktif (handler.js memberi pengecualian lewat
// kunci 'owner/safemode.js'), supaya owner selalu punya jalur keluar.
//
// Semua aksi dicatat ke audit log (lib/audit-log.js) — tanpa isi pesan.
let { readSafeMode, enterSafeMode, exitSafeMode } = require('../../lib/safe-mode')
let { logOwnerCommand } = require('../../lib/audit-log')

let handler = async (m, { conn, args, text }) => {
  let root = __dirname + '/../..'
  let state = readSafeMode({ rootDir: root })
  let sub = (args[0] || '').toLowerCase()

  if (!sub) {
    if (!state.active) return m.reply('Mode aman: *MATI* (bot normal).\nKetik *.safemode on <alasan>* untuk masuk mode aman.')
    return m.reply('Mode aman: *AKTIF*\nAlasan: ' + state.reason + '\nSejak: ' + (state.at || 'tidak tercatat') + '\nPerintah owner tidak bisa dipakai dulu.\nKetik *.safemode off ya* untuk keluar dari mode aman.')
  }

  if (sub === 'on') {
    let reason = text.replace(/^\s*on\s*/i, '').trim() || 'diaktifkan manual oleh owner'
    enterSafeMode({ rootDir: root, reason })
    try { global.__safeMode = readSafeMode({ rootDir: root }) } catch {}
    try { logOwnerCommand({ command: 'safemode', senderJid: m.sender, chatId: m.chat, result: 'ok', reason: 'masuk mode aman: ' + reason.slice(0, 100) }) } catch {}
    return m.reply('Mode aman *AKTIF*: ' + reason + '\nPerintah owner diblokir sampai owner menyetujui.')
  }

  if (sub === 'off') {
    if ((args[1] || '').toLowerCase() !== 'ya') {
      return m.reply('Yakin keluar dari mode aman?\nKetik *.safemode off ya* untuk mengonfirmasi.' + (state.active ? '\nAlasan mode aman saat ini: ' + state.reason : '\nMode aman sedang tidak aktif.'))
    }
    exitSafeMode({ rootDir: root })
    try { global.__safeMode = { active: false, reason: '', at: null } } catch {}
    try { logOwnerCommand({ command: 'safemode', senderJid: m.sender, chatId: m.chat, result: 'ok', reason: 'keluar mode aman (disetujui owner)' }) } catch {}
    return m.reply('Mode aman *MATI*. Perintah owner bisa dipakai lagi.')
  }

  return m.reply('Pakai: *.safemode* (status), *.safemode on <alasan>*, atau *.safemode off ya*.')
}

handler.help = ['safemode']
handler.tags = ['owner']
handler.command = /^(safemode|safemod)$/i
handler.owner = true

module.exports = handler
