// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/fun/putus.js -> plugins/fun/putus.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
/**
 * Putus - End relationship
 */

const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const pluginConfig = {
    // [Audit bentrok 2026-12-04] 'putus' dipakai plugins/fun/fun-putus.js (global.db).
    name: 'breakup',
    alias: ['cerai', 'brkp'],
    category: 'fun',
    description: 'Memutuskan hubungan dengan pasangan',
    usage: '.putus',
    example: '.putus',
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    cooldown: 60,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    const db = getDatabase()
    let senderData = db.getUser(m.sender) || {}
    if (!senderData.fun) senderData.fun = {}
    if (!senderData.fun.pasangan) {
        await m.react?.('❌')
        return m.reply(
            `❌ *Kamu gak ada pacar wehh*\n\n` +
            `Cari dulu dengan \`${m.prefix}tembak @tag\``
        )
    }
    const exPartner = senderData.fun.pasangan
    let exData = db.getUser(exPartner) || {}
    delete senderData.fun.pasangan
    if (exData.fun?.pasangan === m.sender) {
        delete exData.fun.pasangan
        db.setUser(exPartner, exData)
    }
    db.setUser(m.sender, senderData)
    await m.react?.('💔')
    await m.reply(
        `💔 *PUTUS!*\n\n` +
        `@${m.sender.split('@')[0]} dan @${exPartner.split('@')[0]} resmi putus !!\n\n` +
        `Semoga mendapat yang lebih baik! 🙏`, m.chat, { mentions: [m.sender, exPartner] })
}

module.exports = wrapRichbot(pluginConfig, handler);
