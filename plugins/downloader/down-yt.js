// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/downloader/down-yt.js -> plugins/downloader/down-yt.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch G 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage16-batchG.md).
// - DIPANGKAS ke ytinfo saja: perintah yt/ytmp3/yta/ytmp4/ytv milik file lain
//   (ytmp3/ytmp4 sudah ada di bot; regex sumber /^(yt|ytinfo)$/i akan bentrok).
//   Cabang yt/ytmp3/ytmp4 + scraper ymcdn + kompres ffmpeg + tombol dibuang.
// - Impor fork-baileys -> paket baileys terinstall (prepareWAMessageMedia hanya
//   dipakai cabang yang dibuang, ikut terhapus). yt-search sudah terinstall.
// - m.react tidak ada di target -> m.react?.(...).
const yts = require('yt-search');

const BOT_NAME = 'xorizn-bot'

// ============================================================
// YOUTUBE ID EXTRACTOR
// ============================================================

function extractVideoId(url) {
    if (!url) return null
    let match = null

    if (url.includes('youtube.com/shorts/') || url.includes('youtu.be/')) {
        match = /\/([a-zA-Z0-9\-_]{11})/.exec(url)
    } else if (url.includes('youtube.com')) {
        match = /v=([a-zA-Z0-9\-_]{11})/.exec(url)
    } else {
        match = /[a-zA-Z0-9\-_]{11}/.exec(url)
    }

    return match ? match[1] : null
}

// ============================================================
// RESOLVE VIDEO — yt-search only
// ============================================================

async function resolveVideo(text) {
    const isUrl = /youtube\.com|youtu\.be/i.test(text)

    let url = text
    let vid = null

    // ── Kalau bukan URL → search pake yt-search ──
    if (!isUrl) {
        try {
            const search = await yts(text)

            if (search?.videos?.length) {
                vid = search.videos[0]
                url = vid.url
            } else {
                // Coba search lagi dengan query yang lebih spesifik
                const search2 = await yts({ query: text, pages: 1 })
                if (search2?.videos?.length) {
                    vid = search2.videos[0]
                    url = vid.url
                }
            }
        } catch (e) {
            console.error('[yt-search] keyword search failed:', e.message)
        }

        if (!vid) {
            throw new Error(
                `Video "${text}" tidak ditemukan.\n\n` +
                `💡 Coba:\n` +
                `• Kirim URL YouTube langsung\n` +
                `• Cek ejaan keyword\n` +
                `• Pakai keyword yang lebih spesifik`
            )
        }
    }

    // ── Kalau URL → ambil metadata ──
    if (isUrl) {
        const videoId = extractVideoId(text)

        if (!videoId) {
            throw new Error('URL YouTube tidak valid')
        }

        // Coba yt-search by videoId
        try {
            const info = await yts({ videoId })

            if (info) {
                vid = info
            }
        } catch (e) {
            console.error('[yt-search] videoId lookup failed:', e.message)
        }

        // Fallback: yts(url)
        if (!vid) {
            try {
                const detail = await yts(text)
                if (detail?.videos?.length) {
                    vid = detail.videos[0]
                }
            } catch (e) {
                console.error('[yt-search] url lookup failed:', e.message)
            }
        }

        // Fallback manual (kalau yt-search gagal total)
        if (!vid) {
            vid = {
                videoId,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                title: 'YouTube Video',
                timestamp: '-',
                views: 0,
                ago: '-',
                thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
                author: { name: '-' }
            }
        }
    }

    if (!vid) throw new Error('Video tidak ditemukan')

    // ── Normalisasi output ──
    const videoId = vid.videoId || extractVideoId(url)

    const thumbnail =
        vid.thumbnail ||
        (videoId ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : '')

    return {
        url: vid.url || url,
        videoId,
        title: vid.title || 'YouTube Video',
        timestamp: vid.timestamp || '-',
        views: vid.views || 0,
        ago: vid.ago || '-',
        thumbnail,
        author: vid.author?.name || vid.author || '-'
    }
}

// ============================================================
// HANDLER — ytinfo saja
// ============================================================

let handler = async (m, { text, usedPrefix, command }) => {
    if (!text) throw `Contoh:\n${usedPrefix + command} https://youtu.be/xxx`

    const vid = await resolveVideo(text)

    let info = `✩ *${BOT_NAME} — YT INFO* ✩\n\n`
    info += `♫ *${vid.title}*\n\n`
    info += `⏱️ Duration  › ${vid.timestamp}\n`
    info += `👁️ Views     › ${Number(vid.views || 0).toLocaleString('id-ID')}\n`
    info += `📆 Upload    › ${vid.ago}\n`
    info += `👤 Channel   › ${vid.author}\n`
    info += `🔗 URL       › ${vid.url}`

    return m.reply(info)
}

// ============================================================
// META
// ============================================================

handler.help = ['ytinfo']
handler.tags = ['downloader']
handler.command = /^ytinfo$/i
handler.limit = true

module.exports = handler;
