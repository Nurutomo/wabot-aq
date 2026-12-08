// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot-roleplay/bonk.js -> plugins/roleplay/bonk.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
const { wrapRichbot } = require('../../lib/richbot-wrap')
const config = { name: 'bonk', alias: ['getok'], category: 'roleplay', description: 'Roleplay bonk berbasis teks', usage: '.bonk @user', example: '.bonk @user', isOwner: false, isPremium: false, isGroup: false, isPrivate: false, cooldown: 4, energi: 0, isEnabled: true }
async function handler(m) {
  const target = m.mentionedJid?.[0] || m.quoted?.sender
  const sender = `@${String(m.sender || '').split('@')[0]}`
  const text = target ? `${sender} menggetok kepala @${target.split('@')[0]}! *BONK!* 🔨` : `${sender} menggetok kepalanya sendiri! 🔨`
  await m.reply(text, { mentions: [m.sender, ...(target ? [target] : [])] })
}
module.exports = wrapRichbot(config, handler)