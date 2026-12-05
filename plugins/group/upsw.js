// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/group/upsw.js -> plugins/group/upsw.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/zenith/plugins/group/upsw.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Perintah 'upsw' DIPANGKAS: sudah dipakai plugins/owner/upsw.js lokal.
//   Plugin ini jadi 'upstory'/'storygc'.
// - Impor fork-baileys diarahkan ke paket 'baileys' yang terinstall.
// - generateWAMessageContent/relayMessage tidak ada di LegacyClient ->
//   socket Baileys mentah (sock.sock): upload via raw.waUploadToServer,
//   relay via raw.relayMessage.
// - m.isImage/m.isVideo tidak ada di m target (hanya mtype) -> cek mtype
//   ('imageMessage'/'videoMessage'); begitu pula untuk m.quoted.
// - m.react tidak ada di target -> m.react?.(...).
const { generateWAMessageContent, generateWAMessageFromContent } = require('baileys');
const crypto = require('crypto');
const { probeVideo } = require('../../lib/media-probe');
const pluginConfig = {
    name: 'upstory',
    alias: ['storygc', 'upst', 'stoc'],
    category: 'group',
    description: 'Upload story untuk grup (border hijau)',
    usage: '.upstory <teks> / reply media',
    example: '.upstory Halo semua',
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    cooldown: 10,
    energi: 0,
    isEnabled: true
}

async function sendGroupStatus(raw, jid, content) {

    const inside = await generateWAMessageContent(content, {
        upload: raw.waUploadToServer
    })

    const messageSecret = crypto.randomBytes(32)

    const msg = generateWAMessageFromContent(jid, {
        messageContextInfo: {
            messageSecret
        },
        // 2026-12-02: pakai groupStatusMessage (v1), bukan V2 — media
        // (foto/video) tidak ke-render dengan V2 walau teks jalan.
        groupStatusMessage: {
            message: {
                ...inside,
                messageContextInfo: {
                    messageSecret
                }
            }
        }
    }, {})

    await raw.relayMessage(jid, msg.message, {
        messageId: msg.key.id
    })
}

async function handler(m, { sock }) {

    if (!m.isGroup) {
        return m.reply("❌ Fitur ini hanya bisa dipakai di grup.")
    }

    const text = m.text || ''
    let content = {}

    const isImage = (x) => x && (x.mtype === 'imageMessage' || /image/.test(x.mimetype || ''))
    const isVideo = (x) => x && (x.mtype === 'videoMessage' || /video/.test(x.mimetype || ''))

    try {

        if (m.quoted && (isImage(m.quoted) || isVideo(m.quoted))) {

            const buffer = await m.quoted.download()

            if (isImage(m.quoted)) {
                content = {
                    image: buffer,
                    caption: text || ''
                }
            }

            if (isVideo(m.quoted)) {
                const info = await probeVideo(buffer)
                content = {
                    video: buffer,
                    caption: text || '',
                    ...(info.seconds ? { seconds: info.seconds } : {}),
                    ...(info.width ? { width: info.width } : {}),
                    ...(info.height ? { height: info.height } : {})
                }
            }

        }

        else if (isImage(m) || isVideo(m)) {

            const buffer = await m.download()

            if (isImage(m)) {
                content = {
                    image: buffer,
                    caption: text || ''
                }
            }

            if (isVideo(m)) {
                const info = await probeVideo(buffer)
                content = {
                    video: buffer,
                    caption: text || '',
                    ...(info.seconds ? { seconds: info.seconds } : {}),
                    ...(info.width ? { width: info.width } : {}),
                    ...(info.height ? { height: info.height } : {})
                }
            }

        }

        else if (text) {

            content = {
                text: text,
                font: 0,
                backgroundColor: "#FF2E63"
            }

        }

        else {

            return m.reply(
`╭━━━〔 💗 XORIZN-BOT GROUP STORY 💗 〕━━⬣
┃
┃ Darling kirim sesuatu dong~
┃
┃ Cara pakai :
┃
┃ .upstory teks
┃ reply gambar .upstory
┃ reply video .upstory
┃
╰━━━━━━━━━━━━━━━━⬣`)
        }

        const raw = (sock && sock.sock) || sock
        await sendGroupStatus(raw, m.chat, content)

        await m.reply(
`╭━━━〔 💗 XORIZN-BOT STORY 💗 〕━━⬣
┃
┃ 📡 Story grup berhasil dipost~
┃
┃ Sekarang icon grup
┃ punya border hijau 😳
┃
╰━━━━━━━━━━━━━━━━⬣`)

    } catch (err) {

        console.log(err)

        m.reply(
`╭━━━〔 ❌ ERROR 〕━━⬣
┃
┃ Gagal upload story
┃ coba lagi ya darling
┃
╰━━━━━━━━━━━━━━━━⬣`)
    }

}

module.exports = wrapRichbot(pluginConfig, handler);
