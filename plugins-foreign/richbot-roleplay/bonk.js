const config = { name: 'bonk', alias: ['getok'], category: 'roleplay', description: 'Roleplay bonk berbasis teks', usage: '.bonk @user', example: '.bonk @user', isOwner: false, isPremium: false, isGroup: false, isPrivate: false, cooldown: 4, energi: 0, isEnabled: true }
async function handler(m) {
  const target = m.mentionedJid?.[0] || m.quoted?.sender
  const sender = `@${String(m.sender || '').split('@')[0]}`
  const text = target ? `${sender} menggetok kepala @${target.split('@')[0]}! *BONK!* 🔨` : `${sender} menggetok kepalanya sendiri! 🔨`
  await m.reply(text, { mentions: [m.sender, ...(target ? [target] : [])] })
}
export { config, handler }
