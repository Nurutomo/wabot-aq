/**
 * Putus - End relationship
 */

import { getDatabase } from '../../src/lib/xorizn-database.js'
const pluginConfig = {
    name: 'putus',
    alias: ['breakup', 'cerai', 'brkp'],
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

export { pluginConfig as config, handler }
