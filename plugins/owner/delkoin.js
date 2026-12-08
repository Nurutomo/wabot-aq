// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/delkoin.js -> plugins/owner/delkoin.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber:
// src/engine/nimbus/plugins/owner/delkoin.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); isOwner: true pada config
// dipetakan adapter menjadi wrapped.owner = true, ditegakkan dispatcher
// lewat lib/permission.js (checkAccess).
// Patch lokal:
// - alias `delmoney` DICOPOT: bentrok dengan plugins/owner/ekonomi.js
//   Stage 5 (/^(addmoney|delmoney|...)$/i). Sisa: delkoin, kurangkoin,
//   removekoin, delcoin;
// - m.react -> m.react?.(...) (tidak ada di smsg target);
// - m.reply(teks, { mentions }) SALAH: argumen ke-2 m.reply target adalah
//   chatId (lib/wa/normalize.js) -> m.reply(teks, m.chat, { mentions });
// - parsing jumlah dikeraskan (pola bug Stage 5 addexp/delexp): argumen
//   numerik sepanjang >= 10 digit dianggap nomor telepon, bukan jumlah,
//   supaya `.delkoin 628xxx 50000` tidak membaca nomor sebagai jumlah.
// getDatabase() memakai shim target (plugins-foreign/xorizn-bot/
// src/engine/nimbus/src/lib/xorizn-database.js, Stage 10): getUser +
// updateKoin memetakan ke global.db (koin == money).
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const pluginConfig = {
    name: 'delkoin',
    alias: ['kurangkoin', 'removekoin', 'delcoin', 'delk', 'krn', 'rmvk', 'dlcn'],
    category: 'owner',
    description: 'Kurangi koin user',
    usage: '.delkoin <jumlah> @user',
    example: '.delkoin 50000 @user',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

function formatKoin(num) {
    if (num >= 1000000000000) return (num / 1000000000000).toFixed(2) + 'T'
    if (num >= 1000000000) return (num / 1000000000).toFixed(2) + 'B'
    if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M'
    if (num >= 1000) return (num / 1000).toFixed(2) + 'K'
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function extractTarget(m) {
    if (m.quoted) return m.quoted.sender
    if (m.mentionedJid?.length) return m.mentionedJid[0]
    return null
}

async function handler(m, { sock }) {
    const db = getDatabase()
    const args = m.args

    const numArg = args.find(a => !isNaN(a) && !a.startsWith('@') && String(a).replace(/[^0-9]/g, '').length < 10)
    const amount = parseInt(numArg) || 0

    let targetJid = await extractTarget(m)

    if (!targetJid && amount > 0) {
        targetJid = m.sender
    }

    if (!targetJid || amount <= 0) {
        return m.reply(
            `💰 *ᴅᴇʟ ᴋᴏɪɴ*\n\n` +
            `> \`.delkoin <jumlah>\` - dari diri sendiri\n` +
            `> \`.delkoin <jumlah> @user\` - dari user\n\n` +
            `\`Contoh: ${m.prefix}delkoin 50000\``
        )
    }

    if (amount <= 0) {
        return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Jumlah harus lebih dari 0`)
    }

    const user = db.getUser(targetJid)

    if (!user) {
        return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> User tidak ditemukan di database`)
    }

    const newKoin = db.updateKoin(targetJid, -amount)

    await m.react?.('✅')

    await m.reply(
        `✅ *ᴋᴏɪɴ ᴅɪᴋᴜʀᴀɴɢɪ*\n\n` +
        `╭┈┈⬡「 📋 *ᴅᴇᴛᴀɪʟ* 」\n` +
        `┃ 👤 ᴜsᴇʀ: @${targetJid.split('@')[0]}\n` +
        `┃ ➖ ᴋᴜʀᴀɴɢ: *-${formatKoin(amount)}*\n` +
        `┃ 💰 sɪsᴀ: *${formatKoin(newKoin)}*\n` +
        `╰┈┈⬡`,
        m.chat,
        { mentions: [targetJid] }
    )
}

module.exports = wrapRichbot(pluginConfig, handler);
