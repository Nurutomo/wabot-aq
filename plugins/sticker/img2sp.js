// [Stage 16 Batch B 2026-11-29] plugins/sticker/img2sp.js — Port xorizn-bot src/engine/aurora/plugins/sticker/img2sp.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): albumCache + exif + baileys-compat xorizn tidak ada di target -> stub album [] (single-media tetap jalan), addExif target, downloadContentFromMessage dari paket baileys; upload/send pack -> lib/sticker-pack.cjs (butuh jszip, terinstall Batch B); m.quoted.key/id/type/isImage -> smsg target; config -> global.packname.
'use strict'

const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const crypto = require('crypto')
const https = require('https')
const JSZip = require('jszip')
const ffmpeg = require('fluent-ffmpeg')
const { promises: fsp } = require('fs')
const os = require('os')
const path = require('path')
const { downloadContentFromMessage } = require('baileys')

// sharp dimuat malas (helper ini hilang saat pemotongan span adaptasi; sumber memakainya di imageToStickerWebp).
function requireSharp() { return require('sharp') }

const pluginConfig = {
    name: 'img2sp',
    alias: ['i2sp'],
    category: 'sticker',
    description: 'Ubah 1 media atau 1 album (gambar/video) jadi WhatsApp Sticker Pack',
    usage: '.img2sp [-crop|-fit] <nama pack>|<deskripsi>',
    example: '.img2sp -crop Ai Pack|Sticker pack by Ai',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 3,
    isEnabled: true
}

const MAX_STICKER_BYTES = 1024 * 1024
const BASE_WIDTH = 512
const MIN_WIDTH = 240
const RESOLUTION_STEP = 64

function toBuffer(value) {
    if (Buffer.isBuffer(value)) return value
    if (value && value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data)
    if (typeof value === 'string') return Buffer.from(value, 'base64')
    throw new Error('Format buffer tidak dikenali')
}

function toStoredBuffer(buffer) {
    return Buffer.from(buffer).toString('base64')
}

function sha256(buffer) {
    return crypto.createHash('sha256').update(buffer).digest()
}

const { sendCustomStickerPack } = require('../../lib/sticker-pack.cjs')

// Semua logic cache & pencarian album sekarang tinggal di lib bersama,
// biar plugin lain (crm, relaymsg, dst) bisa pake tanpa require img2sp.js.
// Album tidak dilacak bot target (tidak ada hook album) -> findAlbumChildren
// selalu [] sehingga jalur album dilewati dan reply 1 media tetap jalan.
const unwrapAssociatedChild = (child) => child
const findAlbumChildren = () => []


function hydrateMediaBuffers(media) {
    const fields = ['mediaKey', 'fileEncSha256', 'fileSha256']
    const clone = { ...media }

    for (const f of fields) {
        if (typeof clone[f] === 'string') {
            clone[f] = Buffer.from(clone[f], 'base64')
        }
    }

    return clone
}

async function downloadAlbumMedia(mediaMessage, type) {
    const hydrated = hydrateMediaBuffers(mediaMessage)
    const stream = await downloadContentFromMessage(hydrated, type)

    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)

    return Buffer.concat(chunks)
}

function ffprobeDuration(inputPath) {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(inputPath, (err, data) => {
            if (err) return reject(err)
            resolve(data?.format?.duration || 0)
        })
    })
}

function encodeAnimatedWebp(inputPath, outputPath, { width, duration, mode }) {
    const filters = mode === 'crop'
        ? [
            'fps=15',
            'crop=min(iw\\,ih):min(iw\\,ih)',
            `scale=${width}:${width}:flags=lanczos`,
        ]
        : [
            'fps=15',
            `scale=${width}:${width}:force_original_aspect_ratio=decrease:flags=lanczos`,
            `pad=${width}:${width}:(ow-iw)/2:(oh-ih)/2:color=black@0.0`,
        ]

    const outputOptions = ['-loop', '0', '-preset', 'default', '-an', '-vsync', '0', '-vcodec', 'libwebp']
    if (mode !== 'crop') outputOptions.push('-pix_fmt', 'yuva420p')

    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .inputOptions(['-t', String(duration)])
            .videoFilters(filters)
            .outputOptions(outputOptions)
            .save(outputPath)
            .on('end', resolve)
            .on('error', reject)
    })
}

async function videoToStickerWebp(buffer, mode) {
    const tmpDir = os.tmpdir()
    const uid = crypto.randomBytes(6).toString('hex')
    const inputPath = path.join(tmpDir, `img2sp-in-${uid}.mp4`)

    await fsp.writeFile(inputPath, buffer)

    try {
        const rawDuration = await ffprobeDuration(inputPath)

        let duration = Math.min(rawDuration || 10, 10)
        let width = BASE_WIDTH
        let result

        for (let i = 0; i < 30; i++) {
            const outputPath = path.join(tmpDir, `img2sp-out-${uid}-${i}.webp`)

            await encodeAnimatedWebp(inputPath, outputPath, { width, duration, mode })

            const out = await fsp.readFile(outputPath)
            await fsp.unlink(outputPath).catch(() => {})

            result = out

            if (out.length <= MAX_STICKER_BYTES) break
            if (width <= MIN_WIDTH && duration <= 1) break

            if (width > MIN_WIDTH) {
                width = Math.max(MIN_WIDTH, width - RESOLUTION_STEP)
            } else {
                width = BASE_WIDTH
                duration = Math.max(1, duration - 1)
            }
        }

        return result
    } finally {
        await fsp.unlink(inputPath).catch(() => {})
    }
}

async function imageToStickerWebp(buffer, mode) {
    const sharp = requireSharp()

    const resizeOptions = mode === 'crop'
        ? { fit: 'cover', position: 'centre' }
        : { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }

    let width = BASE_WIDTH
    let result

    for (let i = 0; i < 20; i++) {
        const out = await sharp(buffer)
            .resize(width, width, resizeOptions)
            .webp({ quality: 80 })
            .toBuffer()

        result = out

        if (out.length <= MAX_STICKER_BYTES) break
        if (width <= MIN_WIDTH) break

        width = Math.max(MIN_WIDTH, width - RESOLUTION_STEP)
    }

    return result
}

async function convertToStickerBuffer(mediaType, buffer, mode) {
    if (mediaType === 'imageMessage') {
        const webp = await imageToStickerWebp(buffer, mode)
        return { buffer: webp, ext: 'webp', mimetype: 'image/webp', isAnimated: false, isLottie: false }
    }

    if (mediaType === 'videoMessage') {
        const webp = await videoToStickerWebp(buffer, mode)
        return { buffer: webp, ext: 'webp', mimetype: 'image/webp', isAnimated: true, isLottie: false }
    }

    return null
}

async function writeExif(buffer, packname, author) {
    const { addExif } = require('../../lib/sticker-exif')
    return await addExif(buffer, packname || '', author || '')
}

async function buildPackItem(mediaType, rawBuffer, mode, packName, publisher) {
    const converted = await convertToStickerBuffer(mediaType, rawBuffer, mode)
    if (!converted) return null

    const withExif = await writeExif(converted.buffer, packName, publisher)

    return {
        sha256: sha256(withExif).toString('hex'),
        buffer: toStoredBuffer(withExif),
        ext: converted.ext,
        mimetype: converted.mimetype,
        isAnimated: converted.isAnimated,
        isLottie: converted.isLottie,
    }
}

async function processAlbumToPack(sock, m, children, { mode, packName, packDescription, publisher }) {
    await m.reply(`🕕 *ᴅɪᴘʀᴏsᴇs~* 🎤\n\n> Ditemukan ${children.length} media, Ai lagi bikinin sticker pack-nya ya~ ✨`)

    const packItems = []
    const errors = []

    for (const child of children) {
        const unwrapped = unwrapAssociatedChild(child)

        const mediaType = Object.keys(unwrapped.message)
            .find(v => v === 'imageMessage' || v === 'videoMessage')

        if (!mediaType) continue

        try {
            const rawBuffer = await downloadAlbumMedia(
                unwrapped.message[mediaType],
                mediaType === 'imageMessage' ? 'image' : 'video',
            )

            const item = await buildPackItem(mediaType, rawBuffer, mode, packName, publisher)
            if (!item) continue

            packItems.push(item)
        } catch (e) {
            console.error('[img2sp] gagal proses 1 item:', e)
            errors.push(e?.message || String(e))
        }
    }

    if (!packItems.length) {
        const reason = errors[0] ? `\n\n> Error: ${errors[0]}` : ''
        return m.reply(`❌ *ᴀᴅᴜʜ, ɢᴀɢᴀʟ*\n\n> Gagal proses semua media di album ini.${reason}`)
    }

    await sendCustomStickerPack(sock, m, packItems, { name: packName, publisher, description: packDescription })
    return m.reply(`✅ *ʙᴇʀʜᴀsɪʟ~* 🎤✨\n\n> Sticker pack "${packName}" udah jadi, ${packItems.length}/${children.length} media berhasil diolah!`)
}

function parseAlbumArgs(text) {
    let mode = 'fit'
    let cleanText = (text || '').trim()

    const flagMatch = cleanText.match(/^-(crop|fit)\b\s*/i)
    if (flagMatch) {
        mode = flagMatch[1].toLowerCase()
        cleanText = cleanText.slice(flagMatch[0].length)
    }

    const [rawName, rawDescription] = cleanText.split('|')
    const packName = rawName?.trim() || global.packname || 'Sea Album'
    const packDescription = rawDescription?.trim() || undefined

    return { mode, packName, packDescription }
}

async function handler(m, { conn, text: ctxText, usedPrefix }) {
    const sock = rawSock(conn)
    const text = (ctxText || '').trim()

    const { mode, packName, packDescription } = parseAlbumArgs(text)
    const publisher = m.pushName

    if (!m.quoted) {
        return m.reply(
            `📦 *ɪᴍɢ2sᴘ* 🎤\n\n` +
            `> Reply pesan album atau 1 gambar/video buat dijadiin sticker pack ya~ ✨\n\n` +
            `> ${usedPrefix}img2sp [-crop|-fit] <nama pack>|<deskripsi>\n\n` +
            `*ᴄᴏɴᴛᴏʜ:*\n` +
            `> ${usedPrefix}img2sp -crop Ai Pack|Sticker pack by Ai`
        )
    }

    // FIX: quoted (dari serialize.js versi auroraai) gak punya `.chat` maupun `.fromMe`
    // di top-level — yang ada `.key.remoteJid` dan `.key.fromMe`.
    const chatId = m.chat
    const parentId = undefined
    const parentSender = m.quoted.sender || null


    const children = findAlbumChildren(chatId, parentId, parentSender)

    if (children.length) {
        await react(conn, m, '🕕')

        try {
            await processAlbumToPack(sock, m, children, { mode, packName, packDescription, publisher })
            return await react(conn, m, '✅')
        } catch (error) {
            console.error('[img2sp] Error:', error)
            await react(conn, m, '❌')
            return m.reply(`❌ *ᴀᴅᴜʜ, ɢᴀɢᴀʟ*\n\n> ${error.message}\n\n> Coba lagi ya, Ai janji next take bakal lebih bagus~`)
        }
    }

    // Bukan bagian dari album -> bikin pack isi 1 sticker dari media yang di-reply
    // FIX: quoted gak punya `.msg`/`.mimetype`/`.seconds` di top-level — pakai flag
    // isImage/isVideo yang udah disediain serialize.js, dan ambil `seconds` dari
    // dalam `quoted.message[quoted.type]`.
    const q = m.quoted
    const isImage = q.mtype === 'imageMessage'
    const isVideo = q.mtype === 'videoMessage'

    if (!isImage && !isVideo) {
        return m.reply('❌ *ᴀᴅᴜʜ*\n\n> Reply ke gambar atau video buat dijadiin sticker pack ya~')
    }

    const mediaContent = q.msg || {}

    if (isVideo && mediaContent.seconds > 10) {
        return m.reply('❌ *ᴀᴅᴜʜ*\n\n> Video harus berdurasi di bawah 10 detik.')
    }

    await react(conn, m, '🕕')

    try {
        const rawBuffer = await q.download()
        const mediaType = isVideo ? 'videoMessage' : 'imageMessage'

        const item = await buildPackItem(mediaType, rawBuffer, mode, packName, publisher)
        if (!item) throw new Error('Gagal konversi media jadi sticker.')

        await sendCustomStickerPack(sock, m, [item], { name: packName, publisher, description: packDescription })

        await react(conn, m, '✅')
        return m.reply(`✅ *ʙᴇʀʜᴀsɪʟ~* 🎤✨\n\n> Sticker pack "${packName}" udah jadi!`)
    } catch (error) {
        console.error('[img2sp] Error:', error)
        await react(conn, m, '❌')
        return m.reply(`❌ *ᴀᴅᴜʜ, ɢᴀɢᴀʟ*\n\n> ${error.message}\n\n> Coba lagi ya, Ai janji next take bakal lebih bagus~`)
    }
}

handler.help = ['img2sp [-crop|-fit] <nama pack>|<deskripsi> (reply gambar/video/album)']
handler.tags = ['sticker']
handler.command = ['img2sp', 'i2sp']
handler.limit = true

module.exports = handler