// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/dbinary.js -> plugins/tools/dbinary.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
/*
  Fitur tambahan hasil audit FURINA V17 → xorizn-bot.
*/

const pluginConfig = {
    name: 'dbinary',
    alias: ['decodebinary', 'binary2text', 'dbi', 'deco', 'bnry'],
    category: 'tools',
    description: 'Decode binary menjadi teks',
    usage: '.dbinary <binary>',
    example: '.dbinary 1001001 110110 110',
    cooldown: 3,
    energi: 1,
    isEnabled: true
}

async function handler(m) {
    const text = m.text?.trim()
    if (!text) return m.reply(`Contoh: ${m.prefix}dbinary 1000001 1000010`)
    const chunks = text.split(/\s+/)
    if (!chunks.every(x => /^[01]+$/.test(x))) return m.reply('❌ Format binary tidak valid.')
    try {
        const result = chunks.map(x => String.fromCharCode(parseInt(x, 2))).join('')
        return m.reply(result || '❌ Binary kosong.')
    } catch {
        return m.reply('❌ Gagal decode binary.')
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
