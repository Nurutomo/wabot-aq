// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/main/credit.js -> plugins/main/credit.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/main/credit.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: branding xorizn-bot -> wabot-aq.
const pluginConfig = {
    name: 'credit',
    alias: [],
    category: 'main',
    description: 'Menampilkan credit wabot-aq.',
    usage: '.credit',
    example: '.credit',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true,
}

async function handler(m, { sock }) {
    const text = "wabot-aq"

    await m.reply(text)
}

module.exports = wrapRichbot(pluginConfig, handler);
