// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/primbon/tafsirmimpi.js -> plugins/primbon/tafsirmimpi.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/nimbus/plugins/primbon/tafsirmimpi.js; te() xorizn-error diganti fungsi lokal; m.react -> helper raw sock; API api.siputzx.my.id live (cek 2026-11-29).
const axios = require('axios');
function te(prefix, command, pushName) { return `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`${prefix || '.'}${command || '?'}\`\n> Silahkan coba lagi nanti, ${pushName || 'User'}` }
const pluginConfig = {
    name: 'tafsirmimpi',
    alias: ['artimimpi', 'tafs', 'rtm'],  // [Stage 14 coord] mimpi dipangkas — milik richbot-fun-extra/mimpi.js
    category: 'primbon',
    description: 'Cari tafsir mimpi',
    usage: '.tafsirmimpi <kata kunci>',
    example: '.tafsirmimpi bertemu',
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
    const keyword = m.args.join(' ')
    if (!keyword) {
        return m.reply(`🌙 *ᴛᴀꜰsɪʀ ᴍɪᴍᴘɪ*\n\n> Masukkan kata kunci mimpi\n\n\`Contoh: ${m.prefix}tafsirmimpi bertemu\``)
    }
    
    react(m, sock, '🌙')
    
    try {
        const url = `https://api.siputzx.my.id/api/primbon/tafsirmimpi?mimpi=${encodeURIComponent(keyword)}`
        const { data } = await axios.get(url, { timeout: 30000 })
        
        if (!data?.status || !data?.data?.hasil?.length) {
            react(m, sock, '❌')
            return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Tidak ditemukan tafsir untuk: ${keyword}`)
        }
        
        const r = data.data
        let response = `🌙 *ᴛᴀꜰsɪʀ ᴍɪᴍᴘɪ*\n\n`
        response += `> Kata kunci: *${r.keyword}*\n`
        response += `> Ditemukan: *${r.total} hasil*\n\n`
        
        r.hasil.slice(0, 10).forEach((h, i) => {
            response += `*${i+1}. ${h.mimpi}*\n> ${h.tafsir}\n\n`
        })
        
        if (r.total > 10) {
            response += `_...dan ${r.total - 10} hasil lainnya_`
        }
        
        react(m, sock, '✅')
        await m.reply(response)
        
    } catch (error) {
        react(m, sock, '☢')
        m.reply(te(m.prefix, m.command, m.pushName))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
