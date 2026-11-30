// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/game/wwsee.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
import { nightActionHandler } from './werewolf.js'
import te from '../../src/lib/xorizn-error.js'
const pluginConfig = {
    name: 'wwsee',
    alias: ['seer', 'vision', 'wse'],
    category: 'game',
    description: 'Seer night action - See target role',
    usage: '.wwsee <nomor>',
    example: '.wwsee 1',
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
        return await nightActionHandler(m, { sock, command: 'wwsee' })
    } catch (error) {
        console.error('[WWSEE ERROR]', error)
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}

export { pluginConfig as config, handler }