'use strict'
/**
 * Membuka grup agar semua member bisa chat.
 * Diadaptasi dari richbot (ISC) plugins/group/open.js
 * — Stage 9 Batch C (G094), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - Command `open` dan `buka` DIBUANG: keduanya sudah dipakai
 *   plugins/rpg/open.js; yang dipasang hanya `bukagroup` / `opengroup`.
 * - `m.groupMetadata` (tidak ada di `m` target) diganti ctx `groupMetadata`
 *   yang disediakan handler.js; `sock.groupSettingUpdate` diganti sock
 *   mentah `(conn.sock || conn)` (LegacyClient tidak punya method itu).
 * - `m.reply(teks, {mentions})` diganti bentuk `m.reply` target
 *   (argumen ke-2 = chatId).
 * - `te()` (error helper richbot) dibuang; error dilempar sebagai pesan.
 * Gate: admin grup + bot admin (dipaksakan dispatcher).
 * CATATAN: perintah buka/tutup grup bawaan target (`.group open|close`,
 * plugins/group/Grup-seting.js) memakai `conn.groupSettingChange` yang
 * tidak ada di Baileys 7/LegacyClient, jadi plugin ini mengisi kekosongan
 * perintah buka grup yang berfungsi.
 */
let handler = async (m, { conn, groupMetadata }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupSettingUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  try {
    const meta = groupMetadata || await sock.groupMetadata(m.chat)
    if (!meta.announce) {
      return m.reply(
        '⚠️ *ᴠᴀʟɪᴅᴀsɪ ɢᴀɢᴀʟ*\n\n' +
        '> Grup sudah dalam keadaan `terbuka`.\n' +
        '> Semua member sudah bisa mengirim pesan.'
      )
    }
    await sock.groupSettingUpdate(m.chat, 'not_announcement')
    const senderNum = m.sender.split('@')[0]
    const successMsg = `✅ @${senderNum} telah membuka grup ini\n_Sekarang kalian bisa mengirim pesan_`
    return m.reply(successMsg, m.chat, { mentions: [m.sender] })
  } catch (error) {
    return m.reply(
      '❌ *ᴇʀʀᴏʀ*\n\n' +
      '> Gagal membuka grup.\n' +
      `> _${(error && error.message) || error}_`
    )
  }
}
handler.help = ['bukagroup', 'opengroup']
handler.tags = ['group']
handler.command = /^(bukagroup|opengroup|bk|ope)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 10000

module.exports = handler
