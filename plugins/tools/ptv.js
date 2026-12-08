// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/tools/ptv.js -> plugins/tools/ptv.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch B 2026-11-29] ptv — xorizn-bot nimbus; m.quoted.isVideo/m.isVideo (tak ada di normalize target) -> cek mtype videoMessage; m.react -> m.react?.(); sock dari ctx bridge (= LegacyClient), kirim 3-arg gaya Baileys.
const te = require('../../lib/xorizn/xorizn-error.js');
const pluginConfig = {
    name: 'pvideo',
    alias: ['circlevideo', 'cir'],
    category: 'tools',
    description: 'Kirim video sebagai PTV (circle video)',
    usage: '.pvideo (reply video)',
    example: '.pvideo',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock }) {
    let video = null
    
    if (m.quoted && m.quoted.mtype === 'videoMessage') {
        try {
            video = await m.quoted.download()
        } catch (e) {
            return m.reply(`❌ Gagal download video dari quoted.`)
        }
    } else if (m.mtype === 'videoMessage') {
        try {
            video = await m.download()
        } catch (e) {
            return m.reply(`❌ Gagal download video.`)
        }
    }
    
    if (!video) {
        return m.reply(
            `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
            `> Kirim *video* atau *balas video* lalu ketik:\n` +
            `> \`${m.prefix}pvideo\``
        )
    }
    
    await m.reply(`🕕 *ᴍᴇᴍʙᴜᴀᴛ ᴘᴛᴠ...*`)
    
    try {
        await sock.sendMessage(m.chat, {
            video: video,
            mimetype: 'video/mp4',
            gifPlayback: true,
            ptv: true
        }, { quoted: m })
        
        m.react?.('✅')
        
    } catch (err) {
        return m.reply(te(m.prefix, m.command, m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
