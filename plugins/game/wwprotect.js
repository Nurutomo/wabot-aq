// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/game/wwprotect.js -> plugins/game/wwprotect.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/game/wwprotect.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { nightActionHandler } = require('./werewolf.js');
const te = require('../../lib/xorizn/xorizn-error.js');
const pluginConfig = {
    name: 'wwprotect',
    alias: ['protect', 'guardian', 'wpr', 'wwp', 'prtc', 'gua'],
    category: 'game',
    description: 'Guardian night action - Protect target',
    usage: '.wwprotect <nomor>',
    example: '.wwprotect 3',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: true,
    cooldown: 0,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    // PATCH Stage 10 Batch C: config isPrivate tidak dipetakan adapter
    // (wrapped.* tak punya .private), jadi tolak di sini: aksi malam
    // hanya di chat pribadi, supaya role tidak bocor ke grup.
    if (m.isGroup) return m.reply('🔒 Aksi malam Werewolf hanya bisa dipakai di chat pribadi bot.')
    try {
        return await nightActionHandler(m, { sock, command: 'wwprotect' })
    } catch (error) {
        console.error('[WWPROTECT ERROR]', error)
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
