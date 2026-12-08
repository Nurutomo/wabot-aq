// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/main/tqto2.js -> plugins/main/tqto2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/main/tqto2.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: fallback nama bot xorizn-bot -> wabot-aq. Impor config dipetakan
// ke shim baru src/engine/zenith/config.js (salinan shim nimbus yang sudah ada).
const config = require('../../lib/xorizn/zenith-config.js');

const pluginConfig = {
    name: 'tqto2',
    alias: ['thanksto2', 'credits2', 'kredit2', 'tha', 'cred', 'kred'],
    category: 'main',
    description: 'Menampilkan daftar kontributor bot',
    usage: '.tqto2',
    example: '.tqto2',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    const credits = [
        { name: 'Anita', role: 'Lead Staff', icon: '👩‍💻' },
        { name: 'Hair', role: 'Feature Developer', icon: '👨‍💻' },
        { name: 'Albert', role: 'Partner', icon: '🛒' },
        { name: 'Bima', role: 'Partner', icon: '🛒' },
        { name: 'Zanspiw', role: 'Youtuber', icon: '🌐' }
    ]

    await m.reply(`🍟 *Berikut ini adalah orang-orang yang berkontribusi di bot ${config.bot?.name || 'wabot-aq'}*

${credits.map((c, i) => `*${i + 1}*. *${c.name}* [ ${c.icon} ${c.role} ]`).join('\n')}`)
}

module.exports = wrapRichbot(pluginConfig, handler);
