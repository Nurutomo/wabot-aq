// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/sticker/sticker-lumenbrat.js -> plugins/maker/sticker-lumenbrat.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch B 2026-11-29] plugins-foreign/xorizn-bot/src/engine/lumen/plugins/sticker/sticker-lumenbrat.js — Port xorizn-bot src/engine/lumen/plugins/sticker/sticker-lumenbrat.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): conn.sendSticker -> wa-sticker-formatter + raw sock; global.fkontak/stickpack/stickauth -> m/global.packname/author; m.react -> react-helper.
/**
 * Maker Brat xorizn-bot
 * Type   : Plugins ESM
 * Fixed  : Hamm
 */

const { createCanvas, loadImage } = require('@napi-rs/canvas');

const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}
async function sendStickerBuf(conn, m, buffer, opts = {}) {
  const sticker = await new Sticker(buffer, { pack: opts.pack || global.packname || 'wabot-aq', author: opts.author || global.author || 'Nurutomo', type: StickerTypes.FULL, quality: 80 }).toBuffer()
  await rawSock(conn).sendMessage(m.chat, { sticker }, { quoted: m })
}
async function ppUrl(conn, jid) {
  try { return await conn.getProfilePicture(jid) } catch { return await rawSock(conn).profilePictureUrl(jid, 'image') }
}

const TEMPLATE_URL =
  'https://raw.githubusercontent.com/Crashmant/rizky/main/uploads/1780884914544-681.jpeg'

let handler = async (m, { text, conn, usedPrefix, command }) => {
  if (!text) {
    return rawSock(conn).sendMessage(
      m.chat,
      { text: `✨ Contoh:\n${usedPrefix + command} halo member` },
      { quoted: m }
    )
  }

  await react(conn, m, '✨')

  try {
    const res = await fetch(TEMPLATE_URL)
    if (!res.ok) throw new Error(`Gagal fetch template: ${res.status}`)

    const buffer = Buffer.from(await res.arrayBuffer())
    const img = await loadImage(buffer)

    const canvas = createCanvas(img.width, img.height)
    const ctx = canvas.getContext('2d')

    ctx.drawImage(img, 0, 0, img.width, img.height)

    const boardX = img.width * 0.16
    const boardY = img.height * 0.54
    const boardW = img.width * 0.68
    const boardH = img.height * 0.30

    const padding = boardW * 0.08
    const textAreaW = boardW - padding * 2

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#111111'

    function wrapLines(ctx, input, maxWidth) {
      const words = String(input).trim().split(/\s+/)
      const lines = []
      let line = ''

      for (const word of words) {
        const test = line ? `${line} ${word}` : word

        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line)
          line = word
        } else {
          line = test
        }
      }

      if (line) lines.push(line)
      return lines
    }

    let fontSize = 78
    let lines = []

    while (fontSize > 28) {
      ctx.font = `600 ${fontSize}px Arial`
      lines = wrapLines(ctx, text, textAreaW)

      const lineHeight = fontSize * 1.08

      if (lines.length <= 3 && lines.length * lineHeight <= boardH)
        break

      fontSize--
    }

    const showLines = lines.slice(0, 3)
    const lineHeight = fontSize * 1.08

    ctx.font = `600 ${fontSize}px Arial`

    ctx.shadowColor = 'rgba(255,255,255,.45)'
    ctx.shadowBlur = 2
    ctx.shadowOffsetX = 1
    ctx.shadowOffsetY = 1

    const startY =
      boardY +
      boardH / 2 -
      (showLines.length * lineHeight) / 2 +
      lineHeight * 0.42

    showLines.forEach((line, i) => {
      ctx.fillText(
        line,
        boardX + boardW / 2,
        startY + i * lineHeight
      )
    })

    const pngBuffer = canvas.toBuffer('image/png')

    await sendStickerBuf(conn, m, pngBuffer, { pack: global.packname, author: global.author })

    await react(conn, m, '✅')
  } catch (e) {
    console.error(e)
    await react(conn, m, '❌')

    rawSock(conn).sendMessage(
      m.chat,
      { text: '❌ Gagal membuat stiker Brat xorizn-bot.' },
      { quoted: m }
    )
  }
}

handler.help = ['bratlumen', 'lumen']
handler.tags = ['maker']
handler.command = /^(bratlumen|lumen|brn)$/i
handler.limit = true
handler.register = true

module.exports = handler;
