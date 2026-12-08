// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/clan/clanwarscore.js -> plugins/clan/clanwarscore.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/clan/clanwarscore.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/zenith-database.js');
const pluginConfig = {
    name: 'clanwarscore',
    alias: ['warscores', 'scorewar', 'skorwar', 'wars', 'scor', 'skrw'],
    category: 'clan',
    description: 'Lihat skor clan war',
    usage: '.clanwarscore',
    example: '.clanwarscore',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
    const db = getDatabase()
    const user = db.getUser(m.sender)
    
    if (!user.clanId) {
        return m.reply(`❌ Kamu belum punya clan!`)
    }
    
    const clan = db.db.data.clans[user.clanId]
    if (!clan) {
        return m.reply(`❌ Clan tidak ditemukan!`)
    }
    
    if (!db.db.data.activeWars) db.db.data.activeWars = {}
    
    let activeWar = null
    for (const war of Object.values(db.db.data.activeWars)) {
        if (war.attacker === clan.id || war.defender === clan.id) {
            activeWar = war
            break
        }
    }
    
    if (!activeWar) {
        return m.reply(`❌ Clanmu sedang tidak dalam perang!`)
    }
    
    const attackerClan = db.db.data.clans[activeWar.attacker]
    const defenderClan = db.db.data.clans[activeWar.defender]
    const timeLeft = Math.max(0, activeWar.endTime - Date.now())
    const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60))
    const minutesLeft = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60))
    
    let txt = `⚔️ *ᴄʟᴀɴ ᴡᴀʀ ꜱᴄᴏʀᴇ*\n\n`
    txt += `╭┈┈⬡「 🏆 *ꜱᴄᴏʀᴇ* 」\n`
    txt += `┃ ⚔️ ${attackerClan.name}: *${activeWar.attackerScore} pts*\n`
    txt += `┃ 🛡️ ${defenderClan.name}: *${activeWar.defenderScore} pts*\n`
    txt += `╰┈┈┈┈┈┈┈┈⬡\n\n`
    txt += `╭┈┈⬡「 ⏰ *ᴛɪᴍᴇ ʟᴇꜰᴛ* 」\n`
    txt += `┃ ⏱️ ${hoursLeft} jam ${minutesLeft} menit\n`
    txt += `╰┈┈┈┈┈┈┈┈⬡\n\n`
    
    if (activeWar.attackerScore > activeWar.defenderScore) {
        txt += `> 🔥 *${attackerClan.name}* sedang unggul!`
    } else if (activeWar.defenderScore > activeWar.attackerScore) {
        txt += `> 🛡️ *${defenderClan.name}* sedang unggul!`
    } else {
        txt += `> ⚖️ Skor imbang! Ayo menangkan perang!`
    }
    
    await m.reply(txt)
}

module.exports = wrapRichbot(pluginConfig, handler);
