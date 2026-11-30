// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
let handler = async (m, { text }) => {
  if (!text) return m.reply('Masukkan ID grup.\nContoh:\n.banchat2 1203630xxxxx@g.us')

  let id = text.trim()

  if (!id.endsWith('@g.us'))
    return m.reply('ID grup tidak valid.\nFormat: 12036xxxxx@g.us')

  if (!global.db.data.chats[id])
    global.db.data.chats[id] = {}

  global.db.data.chats[id].isBanned = true

  m.reply(`✅ Grup berhasil dibanned:\n${id}`)
}

handler.help = ['banchat2']
handler.tags = ['owner']
handler.command = /^banchat2$|^bnc$/i
handler.owner = true
handler.rowner = true // [Stage 11 Batch E] owner-gating target: rowner, bukan owner saja
handler.limit = false

module.exports = handler