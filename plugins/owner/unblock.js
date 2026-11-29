// Diadaptasi dari HITOSHIMD-V4 (MIT) plugins/game/unblock.js — Stage 5 Batch A, 2026-11-29.
// Pasangan .block: buka blokir nomor. Perubahan: kontrak handler wabot-aq;
// updateBlockStatus lewat raw socket ((conn.sock) || conn, Baileys 7);
// target nomor dari mention / reply / angka / private chat. Owner-only (rowner).
const rawSock = (conn) => (conn && conn.sock) || conn

function resolveTarget(m, text) {
  if (!m.isGroup) return m.chat
  if (m.mentionedJid && m.mentionedJid[0]) return m.mentionedJid[0]
  if (m.quoted) return m.quoted.sender
  const num = (text || '').replace(/[^0-9]/g, '')
  if (num) return num + '@s.whatsapp.net'
  return null
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  if (typeof sock.updateBlockStatus !== 'function') throw 'Socket WhatsApp belum siap (updateBlockStatus tidak tersedia).'
  const mem = resolveTarget(m, text)
  if (!mem) throw `Tag nomornya!\nContoh: ${usedPrefix}unblock @user`
  await sock.updateBlockStatus(mem, 'unblock')
  const num = String(mem).split('@')[0]
  if (m.isGroup) {
    await conn.reply(m.chat, `Berhasil membuka blokir @${num}`, m, { contextInfo: { mentionedJid: [mem] } })
  } else {
    await m.reply(`Berhasil membuka blokir @${num}`)
  }
}
handler.help = ['unblock [@user]']
handler.tags = ['owner']
handler.command = /^(unblock|unblok|nbl)$/i
handler.rowner = true

module.exports = handler
