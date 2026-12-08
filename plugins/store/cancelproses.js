// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/store/cancelproses.js -> plugins/store/cancelproses.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { getDatabase } = require('../../lib/xorizn/zenith-database.js');
const pluginConfig = {
    name: 'cancelproses',
    alias: ['batalproses', 'canceltrx', 'canc', 'btl', 'cnc'],
    category: 'store',
    description: 'Batalkan proses transaksi',
    usage: '.cancelproses @buyer',
    example: '.cancelproses @628xxx',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
    const db = getDatabase()
    let sessions = db.setting('transactionSessions') || {}
    
    const mentioned = m.mentionedJid?.[0]
    const quoted = m.quoted?.sender
    const target = mentioned || quoted
    
    if (!target) {
        if (Object.keys(sessions).length === 0) {
            return m.reply(`❌ Tidak ada transaksi aktif`)
        }
        
        let list = `📋 *ᴛʀᴀɴsᴀᴋsɪ ᴀᴋᴛɪꜰ*\n\n`
        for (const [jid, session] of Object.entries(sessions)) {
            list += `> @${jid.split('@')[0]} - ${session.produk} (${session.nominal})\n`
        }
        list += `\n> Batalkan dengan \`${m.prefix}cancelproses @buyer\``
        
        return m.reply(list, m.chat, { mentions: Object.keys(sessions) })
    }
    
    if (!sessions[target]) {
        return m.reply(`❌ Tidak ada transaksi aktif untuk user ini`)
    }
    
    const session = sessions[target]
    delete sessions[target]
    db.setting('transactionSessions', sessions)
    await db.save()
    
    m.reply(
        `✅ *ᴛʀᴀɴsᴀᴋsɪ ᴅɪʙᴀᴛᴀʟᴋᴀɴ*\n\n` +
        `> Produk: ${session.produk}\n` +
        `> Buyer: @${target.split('@')[0]}`,
        m.chat, { mentions: [target] }
    )
}

module.exports = wrapRichbot(pluginConfig, handler);
