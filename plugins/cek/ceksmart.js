// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/cek/cekpintar.js -> plugins/cek/ceksmart.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// Dipangkas ke command bebas "smart" (nama+alias lain bentrok dengan richbot/plugins/cek/ + lokal); m.reply diperbaiki ke (teks, m.chat, {mentions}).
const pluginConfig = {
    name: 'smart',
    alias: [],
    category: 'cek',
    description: 'Cek seberapa pintar kamu',
    usage: '.smart <nama>',
    example: '.smart Budi',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
        const mentioned = m.mentionedJid?.[0] || m.sender

        const iq = Math.floor(Math.random() * 100) + 70
    
    let desc = ''
    if (iq >= 150) {
        desc = 'JENIUS! Einstein level! 🧠✨'
    } else if (iq >= 130) {
        desc = 'Sangat cerdas! 🎓'
    } else if (iq >= 110) {
        desc = 'Di atas rata-rata! 👍'
    } else if (iq >= 90) {
        desc = 'Normal, rata-rata 😊'
    } else {
        desc = 'Tetap semangat belajar! 📚'
    }
    
    let txt = mentioned === m.sender ? `Hai @${mentioned.split('@')[0]}
    
Kepintaran (IQ) kamu *${iq}*
\`\`\`${desc}\`\`\`` : `Kamu ingin ngecek kepintaran @${mentioned.split('@')[0]} yak? 
    
Kepintaran (IQ) dia sebesar *${iq}*
\`\`\`${desc}\`\`\``
    
    await m.reply(txt, m.chat, { mentions: [mentioned] })
}

module.exports = wrapRichbot(pluginConfig, handler);
