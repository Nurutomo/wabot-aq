// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/maker/jail.js -> plugins/maker/jail.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch C 2026-11-29] Hapus import config.js (tidak dipakai); upload tmpfiles.org -> uguu.se (popcat tidak bisa baca URL tmpfiles, terbukti di probe); m.mimetype -> (m.msg||m).mimetype; kirim via sock.sock || sock.
const axios = require('axios');
const pluginConfig = {
    name: 'jail',
    alias: ['prison'],
    category: 'maker',
    description: 'Efek penjara pada foto',
    usage: '.jail (reply foto)',
    example: '.jail',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

// Upload ke uguu.se (tmpfiles.org dl URL tidak bisa dibaca api.popcat.xyz;
// diuji: popcat mengembalikan PNG 500x500 untuk URL uguu, error untuk tmpfiles).
async function uploadToUguu(buffer) {
    try {
        const form = new FormData()
        form.append('files[]', new Blob([buffer], { type: 'image/jpeg' }), 'image.jpg')
        const response = await fetch('https://uguu.se/upload', { method: 'POST', body: form })
        const data = await response.json()
        if (!data.success) return null
        return data.files[0].url
    } catch (e) {
        console.log('Upload Error:', e)
        return null
    }
}

async function handler(m, { sock }) {

    try {

        let buffer = null

        // reply image
        if (
            m.quoted &&
            (
                m.quoted.mimetype?.includes('image') ||
                m.quoted.type === 'imageMessage'
            )
        ) {

            buffer = await m.quoted.download()

        }

        // direct image
        else if (
            (m.msg || m).mimetype?.includes('image')
        ) {

            buffer = await m.download()
        }

        if (!buffer) {

            return await m.reply(
                `❌ Reply / kirim gambar\n\nContoh:\n${pluginConfig.example}`
            )
        }

        const uploaded =
            await uploadToUguu(buffer)

        if (!uploaded) {

            return await m.reply(
                '❌ Upload gambar gagal'
            )
        }

        // API FIX
        const api =
            `https://api.popcat.xyz/jail?image=${encodeURIComponent(uploaded)}`

        const response = await axios.get(api, {
            responseType: 'arraybuffer'
        })

        const image = Buffer.from(response.data)

        const raw = sock.sock || sock
        await raw.sendMessage(
            m.chat,
            {
                image,
                caption: '🔒 *JAIL EFFECT*'
            },
            { quoted: m }
        )

    } catch (error) {

        console.error('Jail Error:', error)

        await m.reply(
            `❌ *GAGAL*\n\n> ${error.message}`
        )
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
