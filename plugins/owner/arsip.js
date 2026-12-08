// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/arsip.js — Stage 5 Batch A, 2026-11-29.
// Arsipkan/buka arsip chat. Perubahan: kontrak xorizn ({config, handler}, sock,
// m.args/m.react) diganti kontrak handler wabot-aq (args/text/usedPrefix dari
// context); chatModify lewat raw socket ((conn.sock) || conn, Baileys 7).
// `.arsip semua` mengarsipkan SEMUA grup — hati-hati, aksinya massal.
// Owner-only (rowner).
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, args, usedPrefix }) => {
  const sock = rawSock(conn)
  if (typeof sock.chatModify !== 'function') throw 'Socket WhatsApp belum siap (chatModify tidak tersedia).'
  const action = (args[0] || '').toLowerCase()
  let targetJid = null
  let archive = true
  if (action === 'buka' || action === 'unarchive') {
    archive = false
    const num = (args[1] || '').replace(/[^0-9]/g, '')
    if (num) targetJid = num + '@s.whatsapp.net'
    else if (m.quoted) targetJid = m.quoted.sender
    else if (!m.isGroup) targetJid = m.chat
  } else if (action === 'semua') {
    const groups = await sock.groupFetchAllParticipating()
    const groupIds = Object.keys(groups || {})
    let count = 0
    for (const jid of groupIds) {
      try {
        await sock.chatModify({ archive: true, lastMessages: [] }, jid)
        count++
      } catch {}
    }
    return m.reply(`📁 *${count} grup berhasil diarsipkan.*\n\n> Private chat tidak bisa diarsipkan sekaligus.`)
  } else {
    if (m.mentionedJid && m.mentionedJid.length > 0) targetJid = m.mentionedJid[0]
    else if (m.quoted) targetJid = m.quoted.sender
    else if (args[0]) {
      const num = args[0].replace(/[^0-9]/g, '')
      if (num) targetJid = num + '@s.whatsapp.net'
    } else if (!m.isGroup) targetJid = m.chat
  }
  if (!targetJid) {
    return m.reply(
      `📁 *ARSIP CHAT*\n\n> \`${usedPrefix}arsip 628xxx\` — Arsipkan chat nomor itu\n` +
      `> \`${usedPrefix}arsip\` (di private chat) — Arsipkan chat ini\n` +
      `> \`${usedPrefix}arsip\` (reply pesan) — Arsipkan chat pengirim\n` +
      `> \`${usedPrefix}arsip buka 628xxx\` — Keluarkan dari arsip\n` +
      `> \`${usedPrefix}arsip semua\` — Arsipkan semua grup sekaligus`
    )
  }
  await sock.chatModify({ archive, lastMessages: [] }, targetJid)
  const target = targetJid.split('@')[0]
  return m.reply(
    archive
      ? `📁 *CHAT DIARSIPKAN*\n\n> Target: ${target}\n> Gunakan \`${usedPrefix}arsip buka ${target}\` kalau mau dibuka lagi!`
      : `📂 *ARSIP DIBUKA*\n\n> Target: ${target}`
  )
}
handler.help = ['arsip [628xxx|buka|semua]']
handler.tags = ['owner']
handler.command = /^(archive|arsip|arc)$/i
handler.rowner = true

module.exports = handler
