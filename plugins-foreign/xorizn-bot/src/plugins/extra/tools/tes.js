// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot extra tools/tes.js — branding donor -> wabot-aq.

let handler = async (m, { sock, usedPrefix, command }) => {
  await m.reply(`wabot-aq aktif! [${usedPrefix}${command}]`)
}

handler.command = ['tes']
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

export default handler
