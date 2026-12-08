// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/star.js — Stage 5 Batch A, 2026-11-29.
// Beri/hapus bintang pada pesan yang di-reply.
// Perubahan: kontrak xorizn ({config, handler}, sock, m.args/m.react,
// m.quoted.key) diganti kontrak handler wabot-aq; chatModify lewat raw socket
// ((conn.sock) || conn, Baileys 7).
// PEMETAAN PENTING: target m.quoted TIDAK punya .key (lihat lib/wa/normalize.js)
// — ID pesan reply diambil dari m.msg.contextInfo.stanzaId, dan fromMe dari
// perbandingan pengirim quoted dengan JID bot. Owner-only (rowner).
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, args, usedPrefix }) => {
  const sock = rawSock(conn)
  if (!m.quoted) {
    return m.reply(
      `⭐ *STAR PESAN*\n\n` +
      `> \`${usedPrefix}star\` (reply pesan) — Beri bintang\n` +
      `> \`${usedPrefix}star hapus\` (reply pesan) — Hapus bintang`
    )
  }
  if (typeof sock.chatModify !== 'function') throw 'Socket WhatsApp belum siap (chatModify tidak tersedia).'
  const unstar = (args[0] || '').toLowerCase() === 'hapus' || (args[0] || '').toLowerCase() === 'unstar'
  const ctx = (m.msg && m.msg.contextInfo) || {}
  const id = ctx.stanzaId
  if (!id) throw 'ID pesan yang di-reply tidak ditemukan (stanzaId kosong).'
  const botJid = String((sock.user && (sock.user.id || sock.user.jid)) || (conn.user && conn.user.jid) || '')
  const fromMe = !!botJid && String(ctx.participant || m.quoted.sender || '') === botJid
  try {
    await sock.chatModify({ star: { messages: [{ id, fromMe }], star: !unstar } }, m.chat)
    return m.reply(unstar ? '❌ *BINTANG DIHAPUS*\n\n> Bintang pada pesan itu sudah dihapus.' : '⭐ *PESAN DITANDAI BINTANG*')
  } catch (err) {
    return m.reply(`❌ *GAGAL*\n\n> Masalah: ${err.message}`)
  }
}
handler.help = ['star [hapus] (reply pesan)']
handler.tags = ['owner']
handler.command = /^(bintang|star|bin)$/i
handler.rowner = true

module.exports = handler
