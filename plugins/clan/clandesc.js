// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/clan/clandesc.js -> plugins/clan/clandesc.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/clan/clandesc.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/zenith-database.js');
const pluginConfig = {
    name: 'clandesc',
    alias: ['editdesc', 'clandescription', 'clac', 'dtd'],
    category: 'clan',
    description: 'Edit deskripsi clan',
    usage: '.clandesc <deskripsi>',
    example: '.clandesc Clan pejuang sejati',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 15,
    energi: 0,
    isEnabled: true
}

const MAX_DESC = 100

async function handler(m) {
    const db = getDatabase()
    const user = db.getUser(m.sender)
    const description = m.text?.trim()
    
    if (!description) {
        return m.reply(`📝 *ᴄʟᴀɴ ᴅᴇꜱᴄʀɪᴘᴛɪᴏɴ*\n\n> Masukkan deskripsi clan baru!\n> Maksimal ${MAX_DESC} karakter\n\n> Contoh: .clandesc Clan pejuang sejati`)
    }
    
    if (description.length > MAX_DESC) {
        return m.reply(`❌ Deskripsi maksimal ${MAX_DESC} karakter!`)
    }
    
    if (!user.clanId) {
        return m.reply(`❌ Kamu belum punya clan!\n> Buat clan dengan *.clancreate*`)
    }
    
    const clan = db.db.data.clans[user.clanId]
    if (!clan) {
        return m.reply(`❌ Clan tidak ditemukan!`)
    }
    
    if (clan.leader !== m.sender) {
        return m.reply(`❌ Hanya *leader* clan yang bisa edit deskripsi!`)
    }
    
    clan.description = description
    await db.save()
    
    let txt = `📝 *ᴄʟᴀɴ ᴅᴇꜱᴄʀɪᴘᴛɪᴏɴ ᴜᴘᴅᴀᴛᴇᴅ!*\n\n`
    txt += `╭┈┈⬡「 📋 *ʜᴀꜱɪʟ* 」\n`
    txt += `┃ 📛 Nama clan: *${clan.name}*\n`
    txt += `┃ 📝 Deskripsi baru:\n`
    txt += `┃ ✨ *${description}*\n`
    txt += `┃ 👑 Leader: @${m.sender.split('@')[0]}\n`
    txt += `╰┈┈┈┈┈┈┈┈⬡`
    
    await m.reply(txt, m.chat,  { mentions: [m.sender] })
}

module.exports = wrapRichbot(pluginConfig, handler);
