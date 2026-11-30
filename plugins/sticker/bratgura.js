// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/sticker/bratgura.js -> plugins/sticker/bratgura.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch B 2026-11-29] plugins-foreign/richbot/plugins/sticker/bratgura.js — Port richbot plugins/sticker/bratgura.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): ElysiaRuntime.config -> global.packname/author; sock.sendImageAsSticker (tidak ada di LegacyClient) -> wa-sticker-formatter + raw sock; m.react -> react-helper.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const { Sticker, StickerTypes } = require('wa-sticker-formatter')
const { wrapRichbot } = require('../../lib/richbot-wrap')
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

  const pluginConfig = {
      name: 'bgura',
      alias: [],
      category: "sticker",
      description: 'Membuat sticker anime chibi dengan teks brat style',
      usage: '.bgura <text>',
      example: '.bgura Besok cenin',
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

  async function handler(m, { sock }) {
      const text = m.args.join(' ')
      if (!text) {
          return m.reply(`*ʙʀᴀᴛᴀɴɪᴍᴇ4 sᴛɪᴄᴋᴇʀ*\n\n> Masukkan teks\n\n\`Contoh: ${m.prefix}bratanime4 Besok cenin\``)
      }

      react(sock, m, '🕕')

      try {
          const bgUrls = [
              'https://files.catbox.moe/m9teca.jpg',
              'https://litter.catbox.moe/akn5gg.jpg',
              'https://tmpfiles.org/dl/wvwAALkspgUu/file.jpg',
              'https://gofile.io/d/s5gzIu',
              'https://put.icu/s/l9b7k5sm.png',
              'https://c.termai.cc/i132/s2x.png'
          ]

          let bgImage = null
          for (const url of bgUrls) {
              try {
                  const response = await axios.get(url, { responseType: 'arraybuffer', timeout: 8000 })
                  bgImage = await loadImage(Buffer.from(response.data))
                  break
              } catch (e) {
                  console.warn(`Bratanime4: Gagal load dari ${url}, mencoba link berikutnya...`)
              }
          }

          if (!bgImage) throw new Error('Semua link gambar gagal dimuat')

          const canvas = createCanvas(bgImage.width, bgImage.height)
          const ctx = canvas.getContext('2d')

          ctx.drawImage(bgImage, 0, 0)

          const W = bgImage.width
          const H = bgImage.height

          const textAreaX = Math.floor(W * 0.55)
          const textAreaY = Math.floor(H * 0.08)
          const textAreaW = Math.floor(W * 0.42)
          const textAreaH = Math.floor(H * 0.80)

          const padding = 10

          let fontSize = 80
          let lines = []

          while (fontSize >= 12) {
              ctx.font = `bold ${fontSize}px Arial`
              lines = getWrappedLines(ctx, text, textAreaW - padding * 2)
              const lineHeight = fontSize * 1.2
              const totalH = lines.length * lineHeight
              if (totalH <= textAreaH - padding * 2) break
              fontSize -= 2
          }

          const lineHeight = fontSize * 1.2
          const totalTextH = lines.length * lineHeight

          const startY = textAreaY + padding + (textAreaH - totalTextH) / 2 + fontSize
          const centerX = textAreaX + (textAreaW / 2)

          ctx.font = `bold ${fontSize}px Arial`
          ctx.fillStyle = '#000000'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'alphabetic'

          lines.forEach((line, i) => {
              ctx.fillText(line, centerX, startY + i * lineHeight)
          })

          const buffer = canvas.toBuffer('image/jpeg')

          await sendStickerBuf(sock, m, buffer, {})

          react(sock, m, '✅')
      } catch (err) {
          console.error('Bratanime4 error:', err)
          react(sock, m, '❌')
          m.reply('❌ Gagal membuat sticker bratanime4, coba lagi nanti.\n> ' + err.message)
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)