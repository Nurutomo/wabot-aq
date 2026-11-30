// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/cek/cekcupu.js -> plugins/cek/cekcupu.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/nimbus/plugins/cek/cekcupu.js; m.reply 2-arg -> 3-arg (m.reply target: text, chatId, options).
const pluginConfig = {
    name: 'cekcupu',
    alias: ['cupu', 'noob', 'ckcp'],
    category: 'cek',
    description: 'Cek tingkat kecupuan kamu',
    usage: '.cekcupu <nama>',
    example: '.cekcupu Budi',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
        const percent = Math.floor(Math.random() * 101)
    const mentioned = m.mentionedJid[0] || m.sender
                    
    let desc = ''
    if (percent >= 90) desc = 'CUPU PARAH! NOOB DETECTED! 🤡'
    else if (percent >= 70) desc = 'Masih newbie nih~ 😅'
    else if (percent >= 50) desc = 'Biasa aja lah 🤔'
    else if (percent >= 30) desc = 'Cukup jago! 💪'
    else desc = 'PRO PLAYER! GG! 🏆'
    
    let txt = mentioned === m.sender ? `Hai @${mentioned.split('@')[0]}
    
Tingkat kecupuan kamu *${percent}%*
\`\`\`${desc}\`\`\`` : `Kamu ingin ngecek tingkat kecupuan @${mentioned.split('@')[0]} yak? 
    
Tingkat kecupuan dia sebesar *${percent}%*
\`\`\`${desc}\`\`\``
    
    await m.reply(txt, m.chat, { mentions: [mentioned] })
}

module.exports = wrapRichbot(pluginConfig, handler);
