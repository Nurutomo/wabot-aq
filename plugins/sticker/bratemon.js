// [Stage 16 Batch B 2026-11-29] plugins/sticker/bratemon.js — Port xorizn-bot src/engine/aurora/plugins/sticker/bratemon.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): ekspor {config,handler} -> fungsi; config xorizn -> global.packname/author; sock.sendImageAsSticker (tidak ada di LegacyClient) -> wa-sticker-formatter + conn.sendFile; m.react -> react-helper.
'use strict'

const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const { Sticker, StickerTypes } = require('wa-sticker-formatter')
async function sendImageAsSticker(conn, chat, buffer, quoted, { packname, author } = {}) {
  const sticker = await new Sticker(buffer, { pack: packname || global.packname || 'wabot-aq', author: author || global.author || 'Nurutomo', type: StickerTypes.FULL, quality: 80 }).toBuffer()
  await conn.sendFile(chat, sticker, 'sticker.webp', '', quoted)
}

const { createCanvas, loadImage } = require('@napi-rs/canvas')
const axios = require('axios')

const pluginConfig = {
    name: 'bratemon',
    alias: ['bratemontext'],
    category: 'sticker',
    description: 'Membuat sticker Doraemon dengan teks di papan',
    usage: '.bratemon <text>',
    example: '.bratemon Hai semua',
    cooldown: 10,
    energi: 1,
    isEnabled: true
}

function getWrappedLines(ctx, text, maxWidth) {
    const words = text.split(' ')
    const lines = []
    let currentLine = ''

    for (const word of words) {
        if (ctx.measureText(word).width > maxWidth) {
            if (currentLine) { lines.push(currentLine); currentLine = '' }
            let charLine = ''
            for (const char of word) {
                if (ctx.measureText(charLine + char).width > maxWidth) {
                    lines.push(charLine)
                    charLine = char
                } else {
                    charLine += char
                }
            }
            if (charLine) currentLine = charLine
        } else {
            const test = currentLine ? `${currentLine} ${word}` : word
            if (ctx.measureText(test).width > maxWidth && currentLine) {
                lines.push(currentLine)
                currentLine = word
            } else {
                currentLine = test
            }
        }
    }
    if (currentLine) lines.push(currentLine)
    return lines
}

async function handler(m, { conn, args, usedPrefix }) {
    const text = (args || []).join(' ')
    if (!text) {
        return m.reply(`🤖 *ʙʀᴀᴛᴇᴍᴏɴ sᴛɪᴄᴋᴇʀ*\n\n> Masukkan teks\n\n\`Contoh: ${usedPrefix}bratemon Hai semua\``)
    }

    await react(conn, m, '🕕')

    try {
        const bgUrl = 'https://files.catbox.moe/22usaw.jpg'
        const response = await axios.get(bgUrl, { responseType: 'arraybuffer' })
        const bgImage = await loadImage(Buffer.from(response.data))

        const canvas = createCanvas(bgImage.width, bgImage.height)
        const ctx = canvas.getContext('2d')

        ctx.drawImage(bgImage, 0, 0)

        // Koordinat papan putih (720x403)
        const boardX = 55
        const boardY = 35
        const boardW = 610
        const boardH = 148

        const padding = 15
        const textAreaW = boardW - padding * 2  // 580
        const textAreaH = boardH - padding * 2  // 118

        // Cari font size terbesar yang muat
        let fontSize = 64
        let lines = []

        while (fontSize >= 10) {
            ctx.font = `bold ${fontSize}px Arial`
            lines = getWrappedLines(ctx, text, textAreaW)
            const lineHeight = fontSize * 1.2
            const totalH = lines.length * lineHeight
            if (totalH <= textAreaH) break
            fontSize -= 2
        }

        const lineHeight = fontSize * 1.2
        const totalH = lines.length * lineHeight

        // Center vertikal
        const startY = boardY + padding + (textAreaH - totalH) / 2 + fontSize

        ctx.font = `bold ${fontSize}px Arial`
        ctx.fillStyle = '#000000'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'alphabetic'

        const centerX = boardX + padding + textAreaW / 2

        lines.forEach((line, i) => {
            ctx.fillText(line, centerX, startY + i * lineHeight)
        })

        const buffer = canvas.toBuffer('image/jpeg')

        await sendImageAsSticker(conn, m.chat, buffer, m, {})

        await react(conn, m, '✅')
    } catch (err) {
        console.error('Bratemon error:', err)
        await react(conn, m, '❌')
        m.reply('❌ Gagal membuat sticker bratemon, coba lagi nanti.\n> ' + err.message)
    }
}

handler.help = ['bratemon <teks>']
handler.tags = ['sticker']
handler.command = ['bratemon', 'bratemontext', 'brtm', 'bxt']
handler.limit = true

module.exports = handler