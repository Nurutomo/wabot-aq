// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/fliptext.js -> plugins/tools/fliptext.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot zenith tools/fliptext.js — murni (tanpa API), verbatim + header.
/*
╔══════════════════════════════════════════════╗
║       👑  𝑹𝑰𝑴𝑼𝑹𝑼 𝑴𝑫 〽️                        ║
╚══════════════════════════════════════════════╝

  Fitur tambahan hasil audit FURINA V17 → xorizn-bot.
*/

const pluginConfig = {
    name: 'fliptext',
    alias: ['baliktext', 'fli', 'blkt'],
    category: 'tools',
    description: 'Membalik susunan teks',
    usage: '.fliptext <teks>',
    example: '.fliptext xorizn-bot',
    cooldown: 3,
    energi: 1,
    isEnabled: true
}

async function handler(m) {
    const text = m.text?.trim()
    if (!text) return m.reply(`Contoh: ${m.prefix}fliptext xorizn-bot`)
    const flipped = [...text].reverse().join('')
    return m.reply(`「 FLIP TEXT 」\n\n• Normal :\n${text}\n\n• Flip :\n${flipped}`)
}

module.exports = wrapRichbot(pluginConfig, handler);
