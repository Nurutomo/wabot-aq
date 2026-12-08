// Adaptasi Stage 8 Batch A dari games-wabot plugins/ceklimit.js untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Perubahan dari sumber: global.DATABASE._data -> global.db.data (target).
// Command 'ceklimit' bebas; .limit (plugins/xp/limit.js) sudah ada dan menampilkan
// hal yang sama dengan kata berbeda — ceklimit dipertahankan sebagai alias kata
// yang berbeda, bukan fitur baru.
let handler = async (m) => {
  let who
  if (m.isGroup) who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.sender
  else who = m.sender
  const user = global.db.data.users[who]
  if (!user) return m.reply('❌ Data user tidak ditemukan!')
  m.reply(`Tersisa ${user.limit} Limit Lagi`)
}
handler.help = ['ceklimit']
handler.tags = ['xp']
handler.command = /^(ceklimit|ckl)$/i
module.exports = handler
