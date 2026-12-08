// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
let handler = async (m, { conn }) => {
  await ((conn && conn.sock) || conn).chatModify({ delete: true, lastMessages: [{ key: m.key, messageTimestamp: m.messageTimestamp }] }, m.chat) // [Stage 11 Batch E] chatModify hanya ada di socket Baileys mentah
  let a = await m.reply("Successfully deleted this chat!")
}

handler.help = ['deletechat'];
handler.tags = ['owner'];
handler.command = /^(delchat|dchat|cleanchat)$|^dlch$|^clnc$/i;
handler.owner = true;
handler.rowner = true // [Stage 11 Batch E] owner-gating target: rowner, bukan owner saja

module.exports = handler
