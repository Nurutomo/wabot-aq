// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/cek/cekgamer.js -> plugins/cek/cekpro.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// Dipangkas ke command bebas "pro" (nama+alias lain bentrok dengan richbot/plugins/cek/ + lokal); m.reply diperbaiki ke (teks, m.chat, {mentions}).
const pluginConfig = {
    name: 'pro',
    alias: [],
    category: 'cek',
    description: 'Cek seberapa pro gamer kamu',
    usage: '.pro <nama>',
    example: '.pro Budi',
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
    const mentioned = m.mentionedJid?.[0] || m.sender
                    
    let desc = ''
    if (percent >= 90) {
        desc = 'PRO PLAYER! Esports level! 🏆'
    } else if (percent >= 70) {
        desc = 'Jago banget! 🎮'
    } else if (percent >= 50) {
        desc = 'Lumayan pro 👍'
    } else if (percent >= 30) {
        desc = 'Masih noob nih 😅'
    } else {
        desc = 'Mending main masak-masakan 🍳'
    }
    
    let txt = mentioned === m.sender ? `Hai @${mentioned.split('@')[0]}
    
Tingkat kegameran kamu *${percent}%*
\`\`\`${desc}\`\`\`` : `Kamu ingin ngecek tingkat kegameran @${mentioned.split('@')[0]} yak? 
    
Tingkat kegameran dia sebesar *${percent}%*
\`\`\`${desc}\`\`\``
    
    await m.reply(txt, m.chat, { mentions: [mentioned] })
}

module.exports = wrapRichbot(pluginConfig, handler);
