// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/primbon/kecocokannamapasangan.js -> plugins/primbon/kecocokannamapasangan.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/nimbus/plugins/primbon/kecocokannamapasangan.js; te() xorizn-error diganti fungsi lokal; m.react -> helper raw sock; API api.siputzx.my.id live (cek 2026-11-29).
const axios = require('axios');
function te(prefix, command, pushName) { return `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`${prefix || '.'}${command || '?'}\`\n> Silahkan coba lagi nanti, ${pushName || 'User'}` }
const pluginConfig = {
    name: 'kecocokannamapasangan',
    alias: ['cocoknama', 'matchname', 'kcck', 'cckn', 'matc'],
    category: 'primbon',
    description: 'Cek kecocokan nama pasangan',
    usage: '.kecocokannamapasangan <nama1> <nama2>',
    example: '.kecocokannamapasangan putu keyla',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function react(m, sock, emoji) { try { const raw = (sock && sock.sock) || sock; if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {} }
async function handler(m, { sock }) {
    if (m.args.length < 2) {
        return m.reply(`💕 *ᴋᴇᴄᴏᴄᴏᴋᴀɴ ɴᴀᴍᴀ*\n\n> Format: nama1 nama2\n\n\`Contoh: ${m.prefix}kecocokannamapasangan putu keyla\``)
    }
    
    const [nama1, nama2] = m.args
    
    react(m, sock, '💕')
    
    try {
        const url = `https://api.siputzx.my.id/api/primbon/kecocokan_nama_pasangan?nama1=${encodeURIComponent(nama1)}&nama2=${encodeURIComponent(nama2)}`
        const { data } = await axios.get(url, { timeout: 30000 })
        
        if (!data?.status || !data?.data) {
            react(m, sock, '❌')
            return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Gagal menganalisa`)
        }
        
        const result = data.data
        const response = `💕 *ᴋᴇᴄᴏᴄᴏᴋᴀɴ ɴᴀᴍᴀ ᴘᴀsᴀɴɢᴀɴ*\n\n` +
            `> 👤 ${result.nama_anda}\n` +
            `> 💑 ${result.nama_pasangan}\n\n` +
            `✅ *ꜱɪꜱɪ ᴘᴏꜱɪᴛɪꜰ:*\n${result.sisi_positif}\n\n` +
            `❌ *ꜱɪꜱɪ ɴᴇɢᴀᴛɪꜰ:*\n${result.sisi_negatif}\n\n` +
            `> _${result.catatan}_`
        
        react(m, sock, '✅')
        await m.reply(response)
        
    } catch (error) {
        react(m, sock, '☢')
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
