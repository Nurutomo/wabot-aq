'use strict'
/**
 * Bisukan grup (tutup grup: hanya admin bisa kirim pesan).
 * Diadaptasi dari xorizn-bot (ISC) src/engine/nimbus/plugins/group/mute.js
 * — Stage 9 Batch C (G055), 2026-11-29.
 *
 * CATATAN: berkas yang terdaftar di seleksi (src/plugins/group/mute.js)
 * hanyalah stub registrasi tanpa handler; kode handler yang diadaptasi di
 * sini berasal dari berkas engine di atas (name 'mute', alias 'bisukan').
 * Perubahan dari sumber: sumber hanya menyetel flag `group.mute` di DB
 * xorizn (tidak pernah menutup grup); di target dipakai mekanisme
 * plugins/group/mutegc.js: `groupSettingUpdate('announcement')` + state
 * `global.db.data.chats[].mutegc` (until 0 = sampai dibuka manual), supaya
 * perintah ini benar-benar menutup grup dan saling cocok dengan
 * `.unmutegc` / `.unmute`. `m.react` dan `m.reply(..., {mentions})` sumber
 * diganti bentuk yang berlaku di target.
 * Gate: admin grup + bot admin (dipaksakan dispatcher via handler.admin /
 * handler.botAdmin). Perintah destruktif ringan (mengubah setelan grup).
 */
let handler = async (m, { conn }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupSettingUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  if (chat.mutegc) return m.reply('❌ Grup sudah dalam keadaan mute.')
  await sock.groupSettingUpdate(m.chat, 'announcement')
  chat.mutegc = { until: 0, by: m.sender }
  return m.reply(`✅ Grup berhasil di-mute oleh @${m.sender.split('@')[0]}\n\nHanya admin yang bisa mengirim pesan.\nKetik *.unmute* untuk membuka kembali.`, m.chat, { mentions: [m.sender] })
}
handler.help = ['mute', 'bisukan']
handler.tags = ['group']
handler.command = /^(mute|bisukan|bi)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
