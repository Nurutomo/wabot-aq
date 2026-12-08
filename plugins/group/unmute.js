'use strict'
/**
 * Buka mute grup.
 * Diadaptasi dari xorizn-bot (ISC) src/engine/nimbus/plugins/group/unmute.js
 * — Stage 9 Batch C (G054), 2026-11-29.
 *
 * Perubahan dari sumber: sumber hanya menyetel flag `group.mute=false` di
 * DB xorizn (tidak pernah membuka grup); di target dipakai mekanisme
 * plugins/group/mutegc.js: `groupSettingUpdate('not_announcement')` +
 * hapus `global.db.data.chats[].mutegc`, supaya perintah ini benar-benar
 * membuka grup dan saling cocok dengan `.mute` / `.mutegc`.
 * Gate: admin grup + bot admin (dipaksakan dispatcher).
 */
let handler = async (m, { conn }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupSettingUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  await sock.groupSettingUpdate(m.chat, 'not_announcement')
  delete chat.mutegc
  return m.reply(`✅ Grup berhasil di-unmute oleh @${m.sender.split('@')[0]}\n\nSemua member sekarang bisa mengirim pesan.`, m.chat, { mentions: [m.sender] })
}
handler.help = ['unmute', 'unbisukan']
handler.tags = ['group']
handler.command = /^(unmute|unbisukan|unb)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
