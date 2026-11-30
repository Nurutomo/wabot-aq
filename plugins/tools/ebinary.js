// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/ebinary.js -> plugins/tools/ebinary.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch B 2026-11-29] ebinary — xorizn-bot zenith ebinary.js; verbatim (murni JS, tanpa endpoint).
/*
  Fitur tambahan hasil audit FURINA V17 → xorizn-bot.
*/

const pluginConfig = {
    name: 'ebinary',
    alias: ['encodebinary', 'text2binary', 'eb', 'enco', 'tey'],
    category: 'tools',
    description: 'Encode teks menjadi binary',
    usage: '.ebinary <teks>',
    example: '.ebinary xorizn-bot',
    cooldown: 3,
    energi: 1,
    isEnabled: true
}

async function handler(m) {
    const text = m.text?.trim()
    if (!text) return m.reply(`Contoh: ${m.prefix}ebinary xorizn-bot`)
    const result = [...text].map(char => char.charCodeAt(0).toString(2)).join(' ')
    return m.reply(result)
}

module.exports = wrapRichbot(pluginConfig, handler);
