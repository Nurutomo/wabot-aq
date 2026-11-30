// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/myip.js -> plugins/tools/myip.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot zenith tools/myip.js — m.react diguard; isOwner:true dipertahankan (config). Endpoint api.ipify.org live (probe 200).
/*
  Fitur tambahan hasil audit FURINA V17 → xorizn-bot.
*/

const axios = require('axios');

const pluginConfig = {
    name: 'myip',
    alias: ['botip', 'publicip', 'publ'],
    category: 'tools',
    description: 'Cek IP publik server bot',
    usage: '.myip',
    example: '.myip',
    isOwner: true,
    cooldown: 10,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
    try {
        m.react?.('🔎')
        const { data } = await axios.get('https://api.ipify.org?format=json', { timeout: 10000 })
        const ip = data?.ip
        if (!ip) throw new Error('IP kosong')
        return m.reply(`🔎 *IP Publik Bot:* ${ip}`)
    } catch (error) {
        console.error('[myip]', error)
        return m.reply('❌ Gagal mengambil IP publik server.')
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
