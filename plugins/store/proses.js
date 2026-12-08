// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/store/proses.js -> plugins/store/proses.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const config = require('../../lib/xorizn/zenith-config.js'); // Batch E: ZENITH_CORE_CONFIG tak ada di shim config target
const { getDatabase } = require('../../lib/xorizn/zenith-database.js');
const pluginConfig = {
    name: 'proses',
    alias: ['prs', 'process', 'prcs'],
    category: 'store',
    description: 'Mulai proses transaksi dengan buyer',
    usage: '.prs',
    example: '.prs',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

const defaultTemplate = `「 *TRANSAKSI DIPROSES* 」

⌚️ JAM     : {jam}
✨ STATUS  : Diproses

*👤 Buyer:*
@{buyer_number} ({buyer})

Mohon tunggu ya, pesanan sedang diproses🙏`

function generateProsesMessage(db, session) {
    const prosesSettings = db.setting('prosesTemplate') || {}
    const template = prosesSettings.template || defaultTemplate
    
    const now = new Date()
    const jam = `${now.getHours().toString().padStart(2, '0')}.${now.getMinutes().toString().padStart(2, '0')}.${now.getSeconds().toString().padStart(2, '0')}`
    const tanggal = `${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}`
    
    return template
        .replace(/{buyer}/gi, session.buyerName)
        .replace(/{buyer_number}/gi, session.buyerNumber)
        .replace(/{jam}/gi, jam)
        .replace(/{time}/gi, jam)
        .replace(/{date}/gi, tanggal)
}

async function handler(m, { sock }) {
    const db = getDatabase()
    
    if (!m.quoted) {
        return m.reply(
            `📦 *ᴘʀᴏsᴇs ᴛʀᴀɴsᴀᴋsɪ*\n\n` +
            `> Reply pesan buyer lalu ketik \`${m.prefix}prs\`\n\n` +
            `*ғʟᴏᴡ:*\n` +
            `1. Reply pesan buyer → \`${m.prefix}prs\`\n` +
            `2. Proses transaksi...\n` +
            `3. Selesai → \`${m.prefix}done\` atau \`${m.prefix}done pesanan|note\``
        )
    }
    
    const buyerJid = m.quoted.sender || m.quotedSender
    const buyerName = m.quoted.pushName || 'Buyer'
    const buyerNumber = buyerJid?.split('@')[0] || ''
    
    if (!buyerJid) {
        return m.reply(`❌ Tidak bisa mendapatkan nomor buyer!`)
    }
    
    let sessions = db.setting('transactionSessions') || {}
    
    if (sessions[buyerJid]) {
        return m.reply(
            `⚠️ Buyer ini sudah ada transaksi aktif!\n\n` +
            `> Nama: ${sessions[buyerJid].buyerName}\n` +
            `> Nomor: ${sessions[buyerJid].buyerNumber}\n\n` +
            `> Hapus: \`${m.prefix}cancelproses @${buyerNumber}\``
        )
    }
    
    const session = {
        buyerJid,
        buyerName,
        buyerNumber,
        sellerJid: m.sender,
        chatJid: m.chat,
        startedAt: Date.now(),
        status: 'processing'
    }
    
    sessions[buyerJid] = session
    db.setting('transactionSessions', sessions)
    await db.save()
    
    
    const prosesMessage = generateProsesMessage(db, session)
    
    // Batch E: forward saluran palsu (forwardingScore 9999 + newsletter fiktif) dihapus.
    await m.reply(prosesMessage, m.chat, { mentions: [buyerJid] })
    
    m.react?.('✅')
}

module.exports = wrapRichbot(pluginConfig, handler);
