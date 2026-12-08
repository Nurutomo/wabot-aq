// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/clan/claninvite.js -> plugins/clan/claninvite.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/clan/claninvite.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const pluginConfig = {
    name: 'claninvite',
    alias: ['inviteclan', 'clae', 'invi'],
    category: 'clan',
    description: 'Invite & langsung tambahkan user ke clan',
    usage: '.claninvite @user',
    example: '.claninvite @user',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
    const db = getDatabase()
    const user = db.getUser(m.sender)

    if (!user?.clanId) return m.reply(`❌ Kamu belum punya clan`)
    if (!db.db.data.clans) db.db.data.clans = {}

    const clan = db.db.data.clans[user.clanId]
    if (!clan) return m.reply(`❌ Clan tidak ditemukan`)

    const target = m.mentionedJid?.[0] || m.quoted?.sender
    if (!target) {
        return m.reply(
            `📨 *CLAN INVITE*\n\n` +
            `Tag atau reply user yang mau diundang\n\n` +
            `Contoh: *.claninvite @user*`
        )
    }

    if (target === m.sender) return m.reply(`❌ Tidak bisa invite diri sendiri`)

    const targetUser = db.getUser(target)
    if (targetUser?.clanId) return m.reply(`❌ User tersebut sudah punya clan`)
    if (clan.members.length >= 50) return m.reply(`❌ Clan sudah penuh (50/50)`)

    clan.members.push(target)
    db.setUser(target, { clanId: user.clanId })
    db.save()

    const emblem = clan.emblem || '🏰'

    await m.reply(
        `${emblem} *INVITED!*\n\n` +
        `@${target.split('@')[0]} bergabung ke *${clan.name}*\n` +
        `Members: ${clan.members.length}/50`, m.chat, 
        { mentions: [m.sender, target] }
    )
}

module.exports = wrapRichbot(pluginConfig, handler);
