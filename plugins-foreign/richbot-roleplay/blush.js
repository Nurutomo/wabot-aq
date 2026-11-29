const config = { name: 'blush', alias: ['malu'], category: 'roleplay', description: 'Roleplay blush berbasis teks', usage: '.blush [@user]', example: '.blush @user', isOwner: false, isPremium: false, isGroup: false, isPrivate: false, cooldown: 4, energi: 0, isEnabled: true }
async function handler(m) {
  const target = m.mentionedJid?.[0] || m.quoted?.sender
  const sender = `@${String(m.sender || '').split('@')[0]}`
  const who = target ? ` gara-gara @${target.split('@')[0]}` : ''
  await m.reply(`${sender} tersipu malu${who}! 😊🌸`, { mentions: [m.sender, ...(target ? [target] : [])] })
}
export { config, handler }
