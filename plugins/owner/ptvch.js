// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/ptvch.js -> plugins/owner/ptvch.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
const config = require('../../lib/xorizn/nimbus-config.js');
const channels = require('../../lib/channels.js'); // [Stage 11 Batch E] saluran bawaan target (.setch / lib/channels.js)
const te = require('../../lib/xorizn/xorizn-error.js');
const pluginConfig = {
    name: 'ptvch',
    alias: ['ptvchanel', 'ptvstory', 'ptvc', 'ptvs'],
    category: 'owner',
    description: 'Kirim video sebagai PTV ke channel',
    usage: '.ptvch (reply video)',
    example: '.ptvch',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    let video = null
    
    if (m.quoted && (m.quoted.isVideo || m.quoted.mtype === 'videoMessage')) {
        try {
            video = await m.quoted.download()
        } catch (e) {
            return m.reply(`❌ Gagal download video dari quoted.`)
        }
    } else if (m.isVideo || m.mtype === 'videoMessage') {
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
            `> \`${m.prefix}ptvch\``
        )
    }
    
    const _ch = (typeof channels.getCurrent === 'function' ? channels.getCurrent() : null)
    const channelId = _ch?.id || config.saluran?.id || global.channelJid
    if (!channelId) return m.reply(`❌ Saluran belum diatur. Atur dulu dengan \`${m.prefix}setch <link saluran>\`.`)
    
    await m.reply(`🕕 *ᴍᴇɴɢɪʀɪᴍ ᴘᴛᴠ ᴋᴇ ᴄʜᴀɴɴᴇʟ...*`)
    
    try {
        // Bentuk 3-arg: LegacyClient meneruskan objek konten apa adanya (pola Stage 10);
        // 2-arg akan jadi teks kosong. Flag ptv dipertahankan di payload.
        await sock.sendMessage(channelId, {
            video: video,
            mimetype: 'video/mp4',
            gifPlayback: true,
            ptv: true
        }, { quoted: m })
        
        return m.reply(`✅ *sᴜᴋsᴇs*\n\n> Video berhasil dikirim ke channel sebagai PTV.`)
        
    } catch (err) {
        return m.reply(te(m.prefix, m.command, m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
