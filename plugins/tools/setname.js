// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/tools/setname.js -> plugins/tools/setname.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch C 2026-11-29] Nama setname -> setnamebot (setname dipakai target); updateProfileName tidak ada di LegacyClient -> via sock.sock || sock; hapus __xoriznCatch.
const pluginConfig = {
    name: 'setnamebot',
    alias: ['setbotnama'],
    category: 'tools',
    description: 'Mengubah nama profil bot',
    usage: '.setname <nama baru>',
    example: '.setname xorizn-bot',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    const newName = m.text?.trim()
    
    if (!newName) {
        await m.reply(
            `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
            `> \`${m.prefix}setname Nama Bot Baru\``
        )
        return
    }
    
    if (newName.length < 1 || newName.length > 25) {
        await m.reply(
            `⚠️ *ᴠᴀʟɪᴅᴀsɪ*\n\n` +
            `> Nama bot harus 1-25 karakter.`
        )
        return
    }
    
    try {
        await (sock.sock || sock).updateProfileName(newName)
        
        await m.reply(
            `✅ *ɴᴀᴍᴀ ʙᴏᴛ ᴅɪᴜʙᴀʜ*\n\n` +
            `> Nama bot sekarang: *${newName}*`
        )
    } catch (error) {
        await m.reply(
            `❌ *ɢᴀɢᴀʟ*\n\n` +
            `> Tidak dapat mengubah nama bot.\n` +
            `> _${error.message}_`
        )
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
