// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/download/snackvideodl.js -> plugins/download/snackvideodl.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] snackvideodl — xorizn-bot src/engine/nimbus/plugins/download/snackvideodl.js (ISC).
// Adaptasi dari sumber:
// - Alias 'sv' DIPANGKAS (bentrok RYO-YAMADA-MD plugins/rpg/survival.js: ["survival", "sv"]).
//   plugins/downloader/snackvideo.js lokal NONAKTIF (handler.disabled, command mati) jadi
//   'snackvideo'/'snackvideodl'/'svdl' bebas dipakai.
// - Import 'src/lib/xorizn-error.js' (te) tidak ada di target -> pesan error literal.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - 'sock.sendMedia' tidak ada di LegacyClient -> 'conn.sendFile' (baca URL video).
// - penangkap error global sumber DIBUANG (bukan bagian target).
const { snackvideo } = require('btch-downloader');

const pluginConfig = {
    name: 'snackvideodl',
    alias: ['svdl', 'snackvideo', 'snac', 'snc'],
    category: 'download',
    description: 'Download video SnackVideo',
    usage: '.svdl <url>',
    example: '.svdl https://www.snackvideo.com/@xxx/video/xxx',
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
            `> \`${m.prefix}svdl <url>\`\n\n` +
            `> Contoh:\n` +
            `> \`${m.prefix}svdl https://www.snackvideo.com/@xxx/video/xxx\``
        )
    }

    if (!url.match(/snackvideo\.com/i)) {
        return m.reply(`❌ URL tidak valid. Gunakan link SnackVideo.`)
    }

    await react('🕕')

    try {
        const data = await snackvideo(url)

        if (!data?.status || !data?.result?.videoUrl) {
            return m.reply(`❌ Gagal mengambil video. Coba link lain.`)
        }

        const result = data.result

        await conn.sendFile(m.chat, result.videoUrl, 'snackvideo.mp4', '', m)

    } catch (err) {
        console.error('[snackvideodl]', err?.message || err)
        return m.reply(`❌ Gagal mengambil video SnackVideo. Coba lagi nanti.`)
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
module.exports.disabled = true;
