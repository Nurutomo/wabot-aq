// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/cek/ceksabar.js -> plugins/cek/cekpatience.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// Dipangkas ke command bebas "patience" (nama+alias lain bentrok dengan richbot/plugins/cek/ + lokal); m.reply diperbaiki ke (teks, m.chat, {mentions}).
const pluginConfig = {
    name: 'patience',
    alias: ['pati'],
    category: 'cek',
    description: 'Cek tingkat kesabaran kamu',
    usage: '.patience <nama>',
    example: '.patience Budi',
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
    if (percent >= 90) desc = 'Sabar level dewa! Zen master~ 🧘'
    else if (percent >= 70) desc = 'Sangat sabar! Terpuji 👏'
    else if (percent >= 50) desc = 'Cukup sabar 😊'
    else if (percent >= 30) desc = 'Kadang emosian dikit 😅'
    else desc = 'Gampang marah nih... 😤'
    
    let txt = mentioned === m.sender ? `Hai @${mentioned.split('@')[0]}
    
Tingkat kesabaran kamu *${percent}%*
\`\`\`${desc}\`\`\`` : `Kamu ingin ngecek tingkat kesabaran @${mentioned.split('@')[0]} yak? 
    
Tingkat kesabaran dia sebesar *${percent}%*
\`\`\`${desc}\`\`\``
    
    await m.reply(txt, m.chat, { mentions: [mentioned] })
}

module.exports = wrapRichbot(pluginConfig, handler);
