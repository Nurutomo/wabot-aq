// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/cek/ceksexy.js -> plugins/cek/ceksexy.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/nimbus/plugins/cek/ceksexy.js; m.reply 2-arg -> 3-arg (m.reply target: text, chatId, options).
const pluginConfig = {
    name: 'ceksexy',
    alias: ['sexy', 'hot', 'cksx'],
    category: 'cek',
    description: 'Cek seberapa sexy kamu',
    usage: '.ceksexy <nama>',
    example: '.ceksexy Budi',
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
    if (percent >= 90) {
        desc = 'SEXY ABIS! 🔥🔥🔥'
    } else if (percent >= 70) {
        desc = 'Hot banget! 😏'
    } else if (percent >= 50) {
        desc = 'Lumayan menggoda~ 😊'
    } else if (percent >= 30) {
        desc = 'Biasa aja sih 🙂'
    } else {
        desc = 'Mungkin cute bukan sexy 😅'
    }
    
    let txt = mentioned === m.sender ? `Hai @${mentioned.split('@')[0]}
    
Tingkat kesexyan kamu *${percent}%*
\`\`\`${desc}\`\`\`` : `Kamu ingin ngecek tingkat kesexyan @${mentioned.split('@')[0]} yak? 
    
Tingkat kesexyan dia sebesar *${percent}%*
\`\`\`${desc}\`\`\``
    
    await m.reply(txt, m.chat, { mentions: [mentioned] })
}

module.exports = wrapRichbot(pluginConfig, handler);
