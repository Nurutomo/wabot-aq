// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/tools/tes.js -> plugins/tools/tes.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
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

module.exports = handler;
