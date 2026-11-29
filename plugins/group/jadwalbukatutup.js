'use strict'
/**
 * Jadwal otomatis buka/tutup grup (WIB).
 * Diadaptasi dari xorizn-bot (ISC)
 * src/engine/lumen/plugins/group/group-jadwalbukatutup.js
 * — Stage 9 Batch C (G058), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - `global.conn.groupSettingUpdate` diganti sock mentah
 *   `(conn.sock || conn)` / `(global.conn.sock || global.conn)` (pola
 *   plugins/group/mutegc.js): LegacyClient tidak punya groupSettingUpdate.
 * - Interval 60 detik dijaga sekali (global._jadwalBukaTutupTimer) supaya
 *   reload plugin oleh watcher tidak menumpuk interval (pola mutegc).
 * - State `global.db.data.chats[].openTime/closeTime` ("HH:MM") dipertahankan.
 * Gate: admin grup + bot admin (dipaksakan dispatcher).
 */
const done = global._jadwalBukaTutupDone || (global._jadwalBukaTutupDone = {})

function ensureTicker() {
  if (global._jadwalBukaTutupTimer) return
  global._jadwalBukaTutupTimer = setInterval(async () => {
    try {
      const conn = global.conn
      const sock = (conn && conn.sock) || conn
      if (!sock || typeof sock.groupSettingUpdate !== 'function') return
      if (!global.db || !global.db.data || !global.db.data.chats) return
      const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
      const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      for (const jid in global.db.data.chats) {
        const chat = global.db.data.chats[jid]
        if (!chat) continue
        try {
          if (chat.openTime === current) {
            const key = `${jid}_open_${current}`
            if (!done[key]) {
              done[key] = true
              await sock.groupSettingUpdate(jid, 'not_announcement')
              await sock.sendMessage(jid, { text: '✅ Grup telah dibuka.\nSekarang semua peserta dapat mengirim pesan.' })
              setTimeout(() => delete done[key], 60000)
            }
          }
          if (chat.closeTime === current) {
            const key = `${jid}_close_${current}`
            if (!done[key]) {
              done[key] = true
              await sock.groupSettingUpdate(jid, 'announcement')
              await sock.sendMessage(jid, { text: '✅ Grup telah ditutup.\nSekarang hanya admin yang dapat mengirim pesan.' })
              setTimeout(() => delete done[key], 60000)
            }
          }
        } catch (e) {
          console.error('[jadwalbukatutup]', e)
        }
      }
    } catch (e) {
      console.error('[jadwalbukatutup]', e)
    }
  }, 60000)
  if (global._jadwalBukaTutupTimer.unref) global._jadwalBukaTutupTimer.unref()
}
ensureTicker()

let handler = async (m, { text, command }) => {
  const _ALIASMAP = { 'buk': 'bukajam', 'tut': 'tutupjam', 'hapu': 'hapusbukajam', 'hp': 'hapustutupjam', 'hps': 'hapusjadwal' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  if (!global.db.data.chats[m.chat]) global.db.data.chats[m.chat] = {}
  let chat = global.db.data.chats[m.chat]

  if (command === 'jadwal') {
    return m.reply(`📅 *JADWAL OTOMATIS GRUP*\n\n🔓 Buka Grup : ${chat.openTime || 'Belum diatur'}\n🔒 Tutup Grup : ${chat.closeTime || 'Belum diatur'}`)
  }

  if (command === 'hapusbukajam') {
    if (!chat.openTime) return m.reply('❌ Jadwal buka grup belum diatur.')
    delete chat.openTime
    return m.reply('✅ Jadwal buka grup berhasil dihapus.')
  }

  if (command === 'hapustutupjam') {
    if (!chat.closeTime) return m.reply('❌ Jadwal tutup grup belum diatur.')
    delete chat.closeTime
    return m.reply('✅ Jadwal tutup grup berhasil dihapus.')
  }

  if (command === 'hapusjadwal') {
    delete chat.openTime
    delete chat.closeTime
    return m.reply('✅ Semua jadwal buka & tutup grup berhasil dihapus.')
  }

  let [jm, mnt] = String(text || '').split(':')
  if (!jm || !mnt) return m.reply(`Contoh:\n.${command} 18:00`)
  jm = parseInt(jm)
  mnt = parseInt(mnt)
  if (isNaN(jm) || jm < 0 || jm > 23) return m.reply('❗ Jam harus antara 0 - 23')
  if (isNaN(mnt) || mnt < 0 || mnt > 59) return m.reply('❗ Menit harus antara 0 - 59')
  const waktu = `${String(jm).padStart(2, '0')}:${String(mnt).padStart(2, '0')}`

  if (command === 'bukajam') {
    chat.openTime = waktu
    return m.reply(`✅ Jadwal buka grup berhasil diatur ke ${waktu} WIB`)
  }
  if (command === 'tutupjam') {
    chat.closeTime = waktu
    return m.reply(`✅ Jadwal tutup grup berhasil diatur ke ${waktu} WIB`)
  }
}

handler.help = ['bukajam', 'tutupjam', 'jadwal', 'hapusbukajam', 'hapustutupjam', 'hapusjadwal']
handler.tags = ['group']
handler.command = /^(bukajam|tutupjam|jadwal|hapusbukajam|hapustutupjam|hapusjadwal|buk|tut|hapu|hp|hps)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
