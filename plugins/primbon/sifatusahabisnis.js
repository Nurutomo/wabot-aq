// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/primbon/sifatusahabisnis.js -> plugins/primbon/sifatusahabisnis.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/nimbus/plugins/primbon/sifatusahabisnis.js; te() xorizn-error diganti fungsi lokal; m.react -> helper raw sock; API api.siputzx.my.id live (cek 2026-11-29).
const axios = require('axios');
function te(prefix, command, pushName) { return `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`${prefix || '.'}${command || '?'}\`\n> Silahkan coba lagi nanti, ${pushName || 'User'}` }
const pluginConfig = {
    name: 'sifatusahabisnis',
    alias: ['usahabisnis', 'sifatbisnis', 'sif', 'usah', 'sifa'],
    category: 'primbon',
    description: 'Cek sifat usaha/bisnis berdasarkan tanggal lahir',
    usage: '.sifatusahabisnis <tgl> <bln> <thn>',
    example: '.sifatusahabisnis 1 1 2000',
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
    if (m.args.length < 3) {
        return m.reply(`💼 *sɪꜰᴀᴛ ᴜsᴀʜᴀ/ʙɪsɴɪs*\n\n> Format: tgl bln thn\n\n\`Contoh: ${m.prefix}sifatusahabisnis 1 1 2000\``)
    }
    
    const [tgl, bln, thn] = m.args
    
    react(m, sock, '💼')
    
    try {
        const url = `https://api.siputzx.my.id/api/primbon/sifat_usaha_bisnis?tgl=${tgl}&bln=${bln}&thn=${thn}`
        const { data } = await axios.get(url, { timeout: 30000 })
        
        if (!data?.status || !data?.data) {
            react(m, sock, '❌')
            return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Gagal menganalisa`)
        }
        
        const r = data.data
        const response = `💼 *sɪꜰᴀᴛ ᴜsᴀʜᴀ/ʙɪsɴɪs*\n\n` +
            `> Lahir: *${r.hari_lahir}*\n\n` +
            `📊 *ᴀɴᴀʟɪsᴀ:*\n${r.usaha}\n\n` +
            `> _${r.catatan}_`
        
        react(m, sock, '✅')
        await m.reply(response)
        
    } catch (error) {
        react(m, sock, '☢')
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
