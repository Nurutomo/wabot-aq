// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/hapussaluran.js — Stage 5 Batch A, 2026-11-29.
// Hapus saluran/newsletter (owner saja). Perubahan: kontrak xorizn
// ({config, handler}, sock) diganti kontrak handler wabot-aq;
// newsletterDelete lewat raw socket ((conn.sock) || conn, Baileys 7).
// PERINGATAN: penghapusan saluran PERMANEN dan tidak bisa dibatalkan.
// Hanya JID @newsletter yang diterima (argumen tanpa suffix ditambah otomatis).
// Owner-only (rowner).
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  if (typeof sock.newsletterDelete !== 'function') throw 'Socket WhatsApp belum siap (newsletterDelete tidak tersedia).'
  let targetJid = (text || '').trim()
  if (!targetJid) {
    return m.reply(
      `🗑️ *HAPUS SALURAN*\n\nSaluran mana yang mau dihapus?\n\n> \`${usedPrefix}hapussaluran <id_saluran>\`\n\n📝 Contoh:\n> \`${usedPrefix}hapussaluran 120363xxx@newsletter\`\n\n⚠️ Saluran akan dihapus secara permanen!`
    )
  }
  if (!targetJid.endsWith('@newsletter')) targetJid += '@newsletter'
  try {
    await sock.newsletterDelete(targetJid)
    return m.reply(`🗑️ *SALURAN DIHAPUS*\n\n> ID: \`${targetJid}\`\n> Saluran sudah dihapus permanen.`)
  } catch (err) {
    return m.reply(`❌ *GAGAL MENGHAPUS SALURAN*\n\n> Masalah: ${err.message}\n\n> Pastikan bot adalah pemilik/admin saluran itu.`)
  }
}
handler.help = ['hapussaluran <id_saluran>']
handler.tags = ['owner']
handler.command = /^(deletenewsletter|deletesaluran|hapussaluran|dltn|dlts|hpss)$/i
handler.rowner = true

module.exports = handler
