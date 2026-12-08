'use strict'
/**
 * Daftar anggota grup (dengan peran + mention).
 * Diadaptasi dari xorizn-bot (ISC) src/engine/zenith/plugins/group/listmember.js
 * — Stage 9 Batch C (G082), 2026-11-29.
 *
 * Perubahan dari sumber: `sock.groupMetadata` diganti sock mentah
 * `(conn.sock || conn)` bila ctx `groupMetadata` tidak tersedia; `m.reply`
 * dengan mentions diganti `sock.sendMessage` mentah (bentuk `m.reply`
 * target: argumen ke-2 adalah chatId, bukan opsi).
 * Bukan duplikat plugins/group/cekmember.js: cekmember menampilkan komposisi
 * grup (jumlah per negara/admin), sedangkan ini daftar per member + mention.
 */
let handler = async (m, { conn, groupMetadata }) => {
  if (!m.isGroup) return m.reply('❌ Perintah ini hanya bisa digunakan di grup.')
  const sock = (conn && conn.sock) || conn
  let meta = groupMetadata
  if (!meta) {
    if (!sock || typeof sock.groupMetadata !== 'function') throw 'Socket WhatsApp belum siap.'
    meta = await sock.groupMetadata(m.chat)
  }
  const participants = (meta && meta.participants) || []
  if (!participants.length) return m.reply('❌ Data anggota grup tidak tersedia.')

  const lines = participants.map((p, i) => {
    const jid = p.jid || p.id || ''
    const role = p.admin === 'superadmin' || p.isSuperAdmin ? '👑 Owner' : p.admin === 'admin' || p.isAdmin ? '⭐ Admin' : '👤 Member'
    return `${i + 1}. ${role} @${jid.split('@')[0]}`
  })
  const mentions = participants.map(p => p.jid || p.id).filter(Boolean)
  return sock.sendMessage(m.chat, {
    text: `👥 *DAFTAR MEMBER*\n\nGrup: *${(meta && meta.subject) || '-'}*\nTotal: *${participants.length}*\n\n${lines.join('\n')}`,
    mentions,
  }, { quoted: m })
}
handler.help = ['listmember', 'memberlist', 'daftarmember', 'listanggota']
handler.tags = ['group']
handler.command = /^(listmember|memberlist|daftarmember|listanggota|lis|mem|daf|lst)$/i
handler.group = true
handler.cooldown = 5000

module.exports = handler
