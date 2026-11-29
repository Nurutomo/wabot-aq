// Diadaptasi dari HITOSHIMD-V4 (MIT) plugins/owner/block.js — Stage 5 Batch A, 2026-11-29.
// Perubahan: kontrak handler wabot-aq (shorekeeper/isCreator/Reply sumber diganti
// conn + m.reply target); updateBlockStatus lewat raw socket ((conn.sock) || conn,
// Baileys 7); target nomor dari mention / reply / angka / private chat.
// Owner-only (rowner). Blokir via WhatsApp: nomor yang diblokir tidak bisa
// menghubungi bot sampai di-unblock (.unblock).
// ALIAS `block` SENGAJA TIDAK DIPASANG: sudah dipakai game blockblast
// (plugins/game/blockblast.js, command ["blockblast", "block", ...]) —
// ditemukan pada cek konflik SEGAR (target-commands.txt tidak memuatnya).
// Dipasang: .blokir / .blok saja.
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
  if (!mem) throw `Tag nomornya!\nContoh: ${usedPrefix}block @user`
  await sock.updateBlockStatus(mem, 'block')
  const num = String(mem).split('@')[0]
  if (m.isGroup) {
    await conn.reply(m.chat, `Berhasil memblokir @${num}`, m, { contextInfo: { mentionedJid: [mem] } })
  } else {
    await m.reply(`Berhasil memblokir @${num}`)
  }
}
handler.help = ['blokir [@user]']
handler.tags = ['owner']
handler.command = /^(blokir|blok)$/i
handler.rowner = true

module.exports = handler
