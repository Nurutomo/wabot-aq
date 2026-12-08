// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/aurora/plugins/search/pinsrich.js -> plugins/search/pinsrich.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] pinsrich — xorizn-bot src/engine/aurora/plugins/search/pinsrich.js (ISC).
// Adaptasi dari sumber:
// - Sub-sistem 'AIRich' ('lib/baileys-compat.js' sumber + kartu Rich HTML yang
//   butuh 'sendEdit') TIDAK ada di target -> DIBUANG; inti pencarian Pinterest
//   (theresapis + unduh thumbnail pinimg + resize 'sharp') dipertahankan, hasil
//   dikirim sebagai gambar biasa (maks. 5) via 'conn.sendFile'.
// - CJS ('require'/'module.exports') -> ESM (seluruh 'plugins-foreign/' dibaca
//   sebagai ESM oleh package.json type:module di akarnya).
// - 'config' sumber tidak dipakai -> impor dibuang; 'm.react' tidak ada di target
//   -> helper reaksi via raw sock.

const axios = require('axios');
const sharp = require('sharp');

const pluginConfig = {
    name: 'pinsrich',
    alias: ['pinrich', 'pinz', 'pinterestrich', 'pinsr', 'pnsr', 'pinr', 'pch'],
    category: 'search',
    description: 'Cari gambar Pinterest (theresapis + pinimg)',
    usage: '.pinsrich <query> [jumlah]',
    example: '.pinsrich xorizn-bot 5',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 2,
    isEnabled: true
}

const API = 'https://theresapis.vercel.app/search/pinterest?q='
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'

const DEFAULT_N = 5
const MAX_N = 10
const FETCH_EXTRA = 5
const SRC_SIZE = '474x'
const GRID_W = 380
const JPEG_Q = 70
const MAX_IMG = 70 * 1024
const CONCURRENCY = 6

const isPin = (u) => /^https?:\/\/[^/]*pinimg\.com\//i.test(u)
const srcOf = (u) => u.replace(/\/(?:originals|\d+x)\//, '/' + SRC_SIZE + '/')
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5)

async function search(q) {
    const { data } = await axios.get(API + encodeURIComponent(q), {
        headers: { 'User-Agent': UA },
        timeout: 20000
    })
    const res = Array.isArray(data?.result) ? data.result : []
    const urls = []
    for (const p of res) {
        const u = p?.directLink || p?.link
        if (typeof u === 'string' && isPin(u) && !urls.includes(u)) urls.push(u)
    }
    return urls
}

async function getImg(url) {
    try {
        const r = await axios.get(srcOf(url), {
            responseType: 'arraybuffer',
            timeout: 20000,
            maxContentLength: 3 * 1024 * 1024,
            headers: {
                'User-Agent': UA,
                Referer: 'https://www.pinterest.com/'
            }
        })
        let buf = Buffer.from(r.data)
        let mime = String(r.headers['content-type'] || '').split(';')[0]
        if (!mime.startsWith('image/') || !buf.length) return null

        try {
            buf = await sharp(buf)
                .resize({ width: GRID_W, withoutEnlargement: true })
                .jpeg({ quality: JPEG_Q, mozjpeg: true })
                .toBuffer()
            mime = 'image/jpeg'
        } catch {}
        if (buf.length > MAX_IMG) return null
        return { url, mime, buf }
    } catch {
        return null
    }
}

async function pool(list, n, fn) {
    const out = new Array(list.length)
    let i = 0
    await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
        while (i < list.length) {
            const k = i++
            out[k] = await fn(list[k])
        }
    }))
    return out
}

async function handler(m, { sock, conn }) {
    const react = async (emoji) => {
        try {
            const raw = (sock && sock.sock) || sock
            if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
        } catch {}
    }
    const prefix = m.prefix || '.'
    let raw = (m.text || '').trim()
    if (!raw) raw = String(m.quoted?.text || m.quoted?.body || '').trim()

    if (!raw) {
        return m.reply(
            '📌 *PINSRICH*\n\n' +
            '> Bot butuh kata kunci dulu.\n\n' +
            '> ' + prefix + 'pinsrich <query> [jumlah]\n\n' +
            '*Contoh:*\n' +
            '> ' + prefix + 'pinsrich xorizn-bot\n' +
            '> ' + prefix + 'pinsrich wallpaper pc 5'
        )
    }

    let n = DEFAULT_N
    const mt = raw.match(/^(.*\S)\s+(\d{1,2})$/)
    if (mt && parseInt(mt[2], 10) > 1) {
        n = Math.min(parseInt(mt[2], 10), MAX_N)
        raw = mt[1]
    }
    const query = raw.slice(0, 100)

    await react('🕕')

    let urls
    try {
        urls = await search(query)
    } catch (e) {
        await react('❌')
        return m.reply('❌ Gagal mencari: ' + (e?.message || e))
    }
    if (!urls.length) {
        await react('❌')
        return m.reply('Tidak ada gambar ditemukan dari Pinterest.')
    }

    const picks = shuffle(urls).slice(0, n + FETCH_EXTRA)
    const got = await pool(picks, CONCURRENCY, getImg)
    const items = got.filter(Boolean).slice(0, n)

    if (!items.length) {
        await react('❌')
        return m.reply('Thumbnail gagal dimuat. Coba kata kunci lain.')
    }

    for (let i = 0; i < items.length; i++) {
        const cap = i === items.length - 1 ? '📌 Pinterest: ' + query + ` (${items.length} gambar)` : ''
        await conn.sendFile(m.chat, items[i].buf, 'pinterest.jpg', cap, m)
    }
    await react('✅')
}

module.exports = wrapRichbot(pluginConfig, handler);
