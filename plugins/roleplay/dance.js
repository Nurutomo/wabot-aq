// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot-roleplay/dance.js -> plugins/roleplay/dance.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
const { wrapRichbot } = require('../../lib/richbot-wrap')
const config = { name: 'dance', alias: ['joget'], category: 'roleplay', description: 'Roleplay dance berbasis teks', usage: '.dance [@user]', example: '.dance @user', isOwner: false, isPremium: false, isGroup: false, isPrivate: false, cooldown: 4, energi: 0, isEnabled: true }
async function handler(m) {
  const target = m.mentionedJid?.[0] || m.quoted?.sender
  const sender = `@${String(m.sender || '').split('@')[0]}`
  const text = target ? `${sender} mengajak @${target.split('@')[0]} berdansa ria bersama! 💃✨` : `${sender} sedang asyik berjoget dengan penuh semangat! 💃✨`
  await m.reply(text, { mentions: [m.sender, ...(target ? [target] : [])] })
}
module.exports = wrapRichbot(config, handler)