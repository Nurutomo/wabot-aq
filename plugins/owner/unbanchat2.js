// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 11 Batch D (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: plugins/owner/unbanchat2.js. Dipasang via adapter ESM
// (lib/plugin-compat.js). Verbatim (tanpa patch): tanpa impor, owner-gated, pelengkap unbanchat.js target (yang hanya untuk chat saat ini).
let handler = async (m, { text }) => {
  if (!text)
    return m.reply('Masukkan ID grup.\nContoh:\n.unbanchat2 1203630xxxxx@g.us')

  let id = text.trim()

  if (!id.endsWith('@g.us'))
    return m.reply('ID grup tidak valid.\nFormat: 12036xxxxx@g.us')

  if (!global.db.data.chats[id])
    global.db.data.chats[id] = {}

  global.db.data.chats[id].isBanned = false

  m.reply(`✅ Grup berhasil di-unban:\n${id}`)
}

handler.help = ['unbanchat2']
handler.tags = ['owner']
handler.command = /^unbanchat2$|^nbn$/i
handler.owner = true
handler.limit = false

module.exports = handler