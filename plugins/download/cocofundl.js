// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/download/cocofundl.js -> plugins/download/cocofundl.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] cocofundl — xorizn-bot src/engine/nimbus/plugins/download/cocofundl.js (ISC).
// Adaptasi dari sumber:
// - Alias 'cf' DIPANGKAS (bentrok plugins/game/judi2.js: cockfight|sabung|cf|chickenstats).
// - Import 'src/lib/xorizn-error.js' (te) tidak ada di target -> pesan error literal.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - 'sock.sendMedia' tidak ada di LegacyClient -> 'conn.sendFile' (baca URL video).
// - penangkap error global sumber DIBUANG (bukan bagian target).
const { cocofun } = require('btch-downloader');

const pluginConfig = {
    name: 'cocofundl',
    alias: ['cfdl', 'cocofun', 'cc', 'ccf'],
    category: 'download',
    description: 'Download video CocoFun',
    usage: '.cfdl <url>',
    example: '.cfdl https://www.cocofun.com/share/post/xxx',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock, conn }) {
    const react = async (emoji) => {
        try {
            const raw = (sock && sock.sock) || sock
            if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
        } catch {}
    }
    const url = m.text?.trim()

    if (!url) {
        return m.reply(
            `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
            `> \`${m.prefix}cfdl <url>\`\n\n` +
            `> Contoh:\n` +
            `> \`${m.prefix}cfdl https://www.cocofun.com/share/post/xxx\``
        )
    }

    if (!url.match(/cocofun\.com/i)) {
        return m.reply(`❌ URL tidak valid. Gunakan link CocoFun.`)
    }

    await react('🕕')

    try {
        const data = await cocofun(url)

        if (!data?.status || !data?.result) {
            return m.reply(`❌ Gagal mengambil video. Coba link lain.`)
        }

        const result = data.result
        const videoUrl = result.no_watermark || result.watermark

        if (!videoUrl) {
            return m.reply(`❌ Video tidak ditemukan.`)
        }

        await conn.sendFile(m.chat, videoUrl, 'cocofun.mp4', '', m)

    } catch (err) {
        console.error('[cocofundl]', err?.message || err)
        return m.reply(`❌ Gagal mengambil video CocoFun. Coba lagi nanti.`)
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
