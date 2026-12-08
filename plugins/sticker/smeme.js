// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/sticker/smeme.js -> plugins/sticker/smeme.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Bridge ElysiaRuntime (drawBrat/uploadToCatboxFile/sendImageAsSticker/pickImage/
//   uploadFile/reactTo) TIDAK ADA di shim target — ditulis ulang standalone:
//   pickImage dari m.quoted/m target, upload via uguu.se + catbox.moe langsung,
//   stiker via lib/sticker.js target (ffmpeg) + conn.sendMessage {sticker}.
// - reply (tak ada di ctx) -> m.reply; sock (tak ada di ctx) -> conn||sock.
const axios = require('axios')
const FormData = require('form-data')
const stickerLib = require('../../lib/sticker.js')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "smeme",
    alias: ["stikermeme", "stie"],
    category: "sticker",
    description: "smeme atas|bawah",
    usage: ".smeme atas|bawah",
    example: ".smeme atas|bawah",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

async function uploadUguu(buffer, ext) {
    const form = new FormData()
    form.append('files[]', buffer, { filename: `meme.${ext}` })
    const res = await axios.post('https://uguu.se/upload.php', form, { headers: form.getHeaders(), timeout: 30000 })
    return res.data?.files?.[0]?.url
}

async function uploadCatbox(buffer, ext) {
    const form = new FormData()
    form.append('reqtype', 'fileupload')
    form.append('fileToUpload', buffer, { filename: `meme.${ext}` })
    const res = await axios.post('https://catbox.moe/user/api.php', form, { headers: form.getHeaders(), timeout: 30000 })
    const url = String(res.data || '').trim()
    return /^https?:\/\//.test(url) ? url : null
}

async function isDirectImage(url) {
    try {
        const r = await axios.get(url, { responseType: 'stream', timeout: 15000, validateStatus: () => true })
        r.data.destroy()
        return r.status === 200 && /^image\//i.test(String(r.headers['content-type'] || ''))
    } catch {
        return false
    }
}

async function uploadForMeme(buffer, mime) {
    const ext = /png/.test(mime) ? 'png' : 'jpg'
    const hosts = [
        // Urutan penting: memegen.link menolak background files.catbox.moe
        // (415) tapi menerima d.uguu.se (200) — uguu dulu, catbox cadangan.
        () => uploadUguu(buffer, ext),
        () => uploadCatbox(buffer, ext),
    ]
    for (const up of hosts) {
        try {
            const url = await up()
            if (url && await isDirectImage(url)) return url
        } catch {}
    }
    return null
}

function pickImage(m) {
    const q = m.quoted
    const qmime = (q?.msg || q)?.mimetype || q?.mimetype || ''
    if (q && /image\//i.test(qmime)) return { mime: qmime, download: () => q.download() }
    const mime = (m.msg || m)?.mimetype || m?.mimetype || ''
    if (/image\//i.test(mime)) return { mime, download: () => m.download() }
    return null
}

const formatMemegenText = (str) => {
    if (!str || !str.trim()) return '_'
    return str.trim()
        .replace(/_/g, '__')
        .replace(/-/g, '--')
        .replace(/ /g, '_')
        .replace(/\?/g, '~q')
        .replace(/%/g, '~p')
        .replace(/#/g, '~h')
        .replace(/\//g, '~s')
        .replace(/\\/g, '~b')
        .replace(/"/g, "''")
        .replace(/&/g, '~a')
}

async function handler(m, { conn, sock, text, usedPrefix, command }) {
    const client = conn || sock
    const p = usedPrefix || '.'
    const image = pickImage(m)

    if (!image) {
        return m.reply(`Kirim/Balas gambar dengan teks:\n${p}${command || 'smeme'} teks atas|teks bawah\n\n❌ Hanya bisa digunakan untuk Gambar (Bukan Stiker)!`)
    }

    const [atas, bawah] = text ? String(text).split('|') : ['', '']

    await m.react?.('⏳')
    await m.reply('Tunggu sebentar ya...')

    try {
        const mediaBuffer = await image.download()
        if (!mediaBuffer?.length) throw new Error('Gagal mengunduh gambar, coba kirim ulang.')

        const imageUrl = await uploadForMeme(mediaBuffer, image.mime || '')
        if (!imageUrl) throw new Error('Gagal mengunggah gambar ke hosting (semua server gagal), coba lagi nanti.')

        const encodedAtas = encodeURIComponent(formatMemegenText(atas))
        const encodedBawah = encodeURIComponent(formatMemegenText(bawah))
        const apiUrl = `https://api.memegen.link/images/custom/${encodedAtas}/${encodedBawah}.png?background=${encodeURIComponent(imageUrl)}`

        const response = await axios.get(apiUrl, {
            responseType: 'arraybuffer',
            timeout: 60000,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
        })

        const resultBuffer = Buffer.from(response.data)
        const stickerBuffer = await stickerLib.sticker(resultBuffer, false, 'wabot-aq', 'wabot-aq')
        await client.sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m })

        await m.react?.('✅')
    } catch (error) {
        console.error('[SMEME ERROR]', error?.message || error)
        await m.react?.('❌')
        return m.reply(`❌ ${error?.message || 'Terjadi kesalahan.'}`)
    }
}
module.exports = wrapRichbot(pluginConfig, handler)