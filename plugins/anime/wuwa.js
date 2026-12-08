// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/anime/wuwa.js -> plugins/anime/wuwa.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch D 2026-11-29] wuwa — xorizn zenith plugins/anime/wuwa.js; import config.js sumber dihapus (tak dipakai); m.react -> helper raw sock; m.prefix via ctx; raw.githubusercontent.com live.
const axios = require('axios');
const pluginConfig = {
    name: 'wuwa',
    alias: ['wuwasheet', 'wutheringwaves', 'wuwa-sheets', 'wu', 'wut', 'ws'],
    category: 'anime',
    description: 'Menampilkan sheet material karakter Wuthering Waves',
    usage: '.wuwa <nama karakter>',
    example: '.wuwa sanhua',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const characters = {
    sanhua: "1102",
    baizhi: "1103",
    lingyang: "1104",
    chixia: "1202",
    encore: "1203",
    mortefi: "1204",
    calcharo: "1301",
    yinlin: "1302",
    yuanwu: "1303",
    yangyang: "1402",
    aalto: "1403",
    jiyan: "1404",
    jianxin: "1405",
    "rover-spectro": "1502",
    verina: "1503",
    taoqi: "1601",
    danjin: "1602",
    "rover-havoc": "1604"
}

async function handler(m, { conn, args, usedPrefix }) {
    const sock = conn.sock || conn
    const react = async (emoji) => {
      try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
    }
    const pfx = usedPrefix || '.'
    args = args || []
    const query = args[0]?.toLowerCase()
    
    if (!query) {
        return m.reply(
            `💕 *ᴡᴜᴛʜᴇʀɪɴɢ ᴡᴀᴠᴇꜱ* 💕\n\n` +
            `╭━━━━━━━━━━━━━━━━━━━━━⬣\n` +
            `┃ ✦ *Cara Pakai*\n` +
            `┃\n` +
            `┃   ${pfx}wuwa <nama karakter>\n` +
            `┃\n` +
            `┃ ✦ *Contoh*\n` +
            `┃\n` +
            `┃   ${pfx}wuwa sanhua\n` +
            `┃   ${pfx}wuwa jiyan\n` +
            `┃\n` +
            `┃ ✦ *List Karakter*\n` +
            `┃\n` +
            `╰━━━━━━━━━━━━━━━━━━━━━⬣\n` +
            `╭━━━━━━━━━━━━━━━━━━━━━⬣\n` +
            `┃ ${Object.keys(characters).join('\n┃ ')}\n` +
            `╰━━━━━━━━━━━━━━━━━━━━━⬣`
        )
    }
    
    await react('💕')
    await m.reply(`⏳ *ᴘʀᴏᴄᴇꜱꜱɪɴɢ...*\n\n💗 *xorizn-bot:* Lagi nyari sheet ${query} darling~ tunggu sebentar yaa 🎮`)
    
    try {
        const charId = characters[query]
        
        if (!charId) {
            return m.reply(
                `💔 *ᴛɪᴅᴀᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ*\n\n` +
                `> Karakter *${query}* tidak ditemukan darling~\n\n` +
                `> *List Karakter:*\n${Object.keys(characters).join('\n• ')}`
            )
        }
        
        const url = `https://raw.githubusercontent.com/DEViantUA/wuthering-waves-elevation-materials/main/character/${charId}.png`
        const response = await axios.get(url, { responseType: 'arraybuffer' })
        
        if (response.status !== 200) {
            throw new Error('Gagal mengambil gambar')
        }
        
        const imageBuffer = Buffer.from(response.data)
        
        await sock.sendMessage(m.chat, {
            image: imageBuffer,
            caption: `💕 *ᴡᴜᴛʜᴇʀɪɴɢ ᴡᴀᴠᴇꜱ* 💕\n\n` +
                    `╭━━━━━━━━━━━━━━━━━━━━━⬣\n` +
                    `┃ ✦ *ᴋᴀʀᴀᴋᴛᴇʀ*: ${query.toUpperCase()}\n` +
                    `┃ ✦ *ɪᴅ*: ${charId}\n` +
                    `┃\n` +
                    `┃ 💗 *xorizn-bot:* Ini sheet materialnya darling~ 🎮\n` +
                    `╰━━━━━━━━━━━━━━━━━━━━━⬣`
        }, { quoted: m })
        
        await react('✅')
        
    } catch (err) {
        console.error('[WuWa] Error:', err)
        await react('💔')
        return m.reply(
            `💔 *ᴇʀʀᴏʀ*\n\n` +
            `> ${err.message}\n\n` +
            `> Coba lagi ya darling~ 🥺`
        )
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
