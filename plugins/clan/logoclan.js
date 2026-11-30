// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/clan/logoclan.js -> plugins/clan/logoclan.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/clan/logoclan.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const fs = require('fs');
const path = require('path');
const { getDatabase } = require('../../lib/xorizn/zenith-database.js');
;
const pluginConfig = {
    name: 'clanlogo',
    alias: ['setlogo', 'clanicon', 'cgo', 'stlg'],
    category: 'clan',
    description: 'Set logo clan (reply gambar)',
    usage: '.clanlogo (reply gambar)',
    example: '.clanlogo',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 20,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    const db = getDatabase()
    const user = db.getUser(m.sender)
    
    if (!user.clanId) {
        return m.reply(`❌ Kamu belum punya clan!\n> Buat clan dengan *.clancreate*`)
    }
    
    const clan = db.db.data.clans[user.clanId]
    if (!clan) {
        return m.reply(`❌ Clan tidak ditemukan!`)
    }
    
    if (clan.leader !== m.sender) {
        return m.reply(`❌ Hanya *leader* clan yang bisa set logo!`)
    }
    
    if (!m.quoted || !m.quoted.message?.imageMessage) {
        return m.reply(`🖼️ *ᴄʟᴀɴ ʟᴏɢᴏ*\n\n> Reply gambar yang ingin dijadikan logo clan!\n\n> Contoh: reply gambar lalu ketik .clanlogo`)
    }
    
    await m.reply('⏳ *Mengupload logo clan...*')
    
    const media = await m.quoted.download()
    const logoDir = path.join(__dirname, '../../temp/clan_logo')
    
    if (!fs.existsSync(logoDir)) {
        fs.mkdirSync(logoDir, { recursive: true })
    }
    
    const logoPath = path.join(logoDir, `${clan.id}.jpg`)
    fs.writeFileSync(logoPath, media)
    
    if (!clan.logo) clan.logo = {}
    clan.logo.url = logoPath
    clan.logo.updatedAt = new Date().toISOString()
    await db.save()
    
    let txt = `🖼️ *ᴄʟᴀɴ ʟᴏɢᴏ ᴜᴘᴅᴀᴛᴇᴅ!*\n\n`
    txt += `╭┈┈⬡「 📋 *ʜᴀꜱɪʟ* 」\n`
    txt += `┃ 📛 Clan: *${clan.name}*\n`
    txt += `┃ 🖼️ Logo baru berhasil disimpan!\n`
    txt += `┃ 👑 Leader: @${m.sender.split('@')[0]}\n`
    txt += `╰┈┈┈┈┈┈┈┈⬡`
    
    await m.reply(txt, m.chat,  { mentions: [m.sender] })
}

module.exports = wrapRichbot(pluginConfig, handler);
