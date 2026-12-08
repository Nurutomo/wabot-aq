// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/sticker/swm.js -> plugins/sticker/swm.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch A 2026-11-29] REBUILD dari xorizn-bot src/engine/nimbus/plugins/sticker/swm.js
// (lihat implementation-stage13-batchA.md).
// Alasan rebuild (bukan salin verbatim):
// - Sumber mengimpor config.js + xorizn-error.js + xorizn-exif.js (tidak ada di target)
//   dan memakai sock.sendImageAsSticker / sendVideoAsSticker (tidak ada di LegacyClient).
// - Rebuild memakai lib/sticker-exif.js (addExif, murni JS) + lib/sticker.js (sticker, ffmpeg/ImageMagick)
//   milik target; kirim stiker lewat conn.sendMessage/sendFile.
// - Alias 'wm' DIPANGKAS: sudah dipakai plugins/sticker/wm.js target.
// - Perilaku dipertahankan: reply stiker -> ganti packname/author (.stickermark packname|author).
// - [Stage 13 koordinator 2026-11-29] `swm` + `stickerwm` dipangkas: sudah
//   dipakai plugins/sticker/sticker.js target (cek dispatch definitif) —
//   command kini `.stickermark` / `.colong`.

// Panggil sebagai method modul (jangan destructure): sticker() memakai this.support.
const exifLib = require('../../lib/sticker-exif.js')
const stickerLib = require('../../lib/sticker.js')

const pluginConfig = {
    name: 'stickermark',
    alias: ['colong', 'srk'],
    category: 'sticker',
    description: 'Mengganti packname dan author pada sticker (reply sticker)',
    usage: '.stickermark <packname> atau .stickermark <packname>|<author>',
    example: '.stickermark BotName',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock, conn, text }) {
    const client = conn || sock
    const quoted = m.quoted

    if (!quoted) {
        return m.reply(
            `🖼️ *sᴛɪᴄᴋᴇʀ ᴡᴀᴛᴇʀᴍᴀʀᴋ*\n\n` +
            `> Reply sticker dengan caption:\n` +
            `> \`${m.prefix}stickermark packname\`\n\n` +
            `*ᴄᴏɴᴛᴏʜ:*\n` +
            `> \`${m.prefix}stickermark BotName\`\n` +
            `> \`${m.prefix}stickermark BotName|Author\` _(packname + author)_`
        )
    }

    const isSticker = quoted.mtype === 'stickerMessage'
    if (!isSticker) {
        return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Reply pesan sticker, bukan ${(quoted.mtype || 'media lain').replace('Message', '')}`)
    }

    const input = (text || '').trim()
    if (!input) {
        return m.reply(
            `❌ *ɢᴀɢᴀʟ*\n\n` +
            `> Masukkan packname\n\n` +
            `*ᴄᴏɴᴛᴏʜ:*\n` +
            `> \`${m.prefix}stickermark BotName\`\n` +
            `> \`${m.prefix}stickermark BotName|Author\` _(+ author)_`
        )
    }

    let packname, author
    if (input.includes('|')) {
        const parts = input.split('|')
        packname = parts[0]?.trim() || ''
        author = parts[1]?.trim() || ''
    } else {
        packname = input
        author = ''
    }

    await m.react?.('🕕')

    try {
        const buffer = await quoted.download()

        if (!buffer || buffer.length === 0) {
            await m.react?.('❌')
            return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Gagal mendownload sticker`)
        }

        const riff = buffer.slice(0, 4).toString('ascii')
        const webpSig = buffer.length >= 12 ? buffer.slice(8, 12).toString('ascii') : ''
        const isWebp = riff === 'RIFF' && webpSig === 'WEBP'

        if (isWebp) {
            const stickerBuffer = await exifLib.addExif(buffer, packname, author)
            await client.sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m })
        } else {
            // Bukan webp (mis. stiker video/mp4): konversi dulu lewat lib/sticker.js target.
            const stickerBuffer = await stickerLib.sticker(buffer, null, packname, author)
            await client.sendFile(m.chat, stickerBuffer, 'sticker.webp', '', m)
        }

        await m.react?.('✅')
    } catch (error) {
        console.error('[SWM] Error:', error.message)
        await m.react?.('☢')
        m.reply(`❌ Gagal mengganti watermark stiker: ${error.message || error}`)
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
