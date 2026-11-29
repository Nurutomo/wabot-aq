// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
let handler = async (m) => {
  const db = global.db?.data?.users
  if (!db) return m.reply('❌ DB tidak ditemukan')

  const list = Object.entries(db)
    .filter(([_, u]) => u?.birthday)

  if (!list.length) return m.reply('❌ Belum ada birthday')

  let text = `📋 *LIST BIRTHDAY*\n\n`

  for (let [jid, u] of list) {
    text += `• @${jid.split('@')[0]} → ${u.birthday}\n`
  }

  m.reply(text, m.chat, { mentions: list.map(v => v[0]) }) // Batch E: m.reply target (teks, chatId, options)
}

handler.help = ['listbirthday']
handler.tags = ['info', 'xp']
handler.command = /^listbirthday$|^liy$/i
export default handler