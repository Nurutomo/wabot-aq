// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/maker/katabgwindah.js -> plugins/maker/katabgwindah.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch B 2026-11-29] plugins-foreign/richbot/plugins/maker/katabgwindah.js — Port richbot plugins/maker/katabgwindah.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): ElysiaRuntime.te (helper teks error richbot) -> pesan error polos; loadImage(URL) -> axios Buffer; m.react -> react-helper.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas')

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

  const FONT_URL = 'https://github.com/rzkrohan/Font/raw/2e114f4712fbab9e290cb822ab7bfe0b02bbcaab/arialnarrow.ttf'
  const BG_URL = 'https://raw.githubusercontent.com/rzkrohan/image-canvas/refs/heads/main/IMG-20261110-WA0238.jpg'
  const FONT_NAME = 'Arial Narrow Catatan'

  let fontReady = false
  async function loadFont() {
      if (fontReady) return
      try {
          const buf = await axios.get(FONT_URL, { responseType: 'arraybuffer', timeout: 15000 }).then(r => r.data)
          GlobalFonts.register(Buffer.from(buf), FONT_NAME)
          fontReady = true
      } catch (e) {}
  }

  const pluginConfig = {
      name: "katabgwindah",
      alias: ["katawindah", "ktbg", "ktw"],
      category: "maker",
      description: "Tulis teks di atas gambar sticky-note",
      usage: ".katabgwindah <teks>",
      example: ".katabgwindah mark tidur, besok ban grup lagi",
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 5,
      energi: 1,
      isEnabled: true,
  }

  async function handler(m, { sock }) {
      const content = m.text?.trim()
      if (!content) {
          return m.reply(`✏️ *CATATAN*\n\nMasukkan teks yang mau ditulis.\n\nContoh:\n${m.prefix}${pluginConfig.name} ${pluginConfig.example.split(' ').slice(1).join(' ')}`)
      }

      try {
          await loadFont()

          const width = 1594
          const height = 3200

          const atasbawah = -650
          const kanankiri = -300
          const zoom = 1

          const textZoom = 1
          const areaWidth = 650
          const areaHeight = 800
          const lineSpacing = 1.0

          const boldMode = 'tebal'
          const boldSize = 1

          const stretchY = 2
          const stretchX = 1

          const canvas = createCanvas(width, height)
          const ctx = canvas.getContext('2d')

          const bgRes = await axios.get(BG_URL, { responseType: 'arraybuffer', timeout: 15000 })
          const bg = await loadImage(Buffer.from(bgRes.data))

          const bgWidth = width * zoom
          const bgHeight = height * zoom

          ctx.drawImage(
              bg,
              (width - bgWidth) / 2,
              (height - bgHeight) / 2,
              bgWidth,
              bgHeight
          )

          const maxChars = 10
          const maxWords = 2

          const centerX = width / 2 + kanankiri
          const centerY = height / 2 + atasbawah

          const words = content.split(/\s+/)
          const lines = []
          let line = []

          for (const word of words) {
              const totalChars = line.join('').length + word.length

              if (
                  line.length >= maxWords ||
                  totalChars > maxChars ||
                  word.length >= maxChars
              ) {
                  if (line.length) lines.push(line.join(' '))
                  line = [word]
              } else {
                  line.push(word)
              }
          }

          if (line.length) lines.push(line.join(' '))

          const extra = boldMode === 'tebal' ? boldSize * 2 : 0

          const maxFontSize = 400
          const minFontSize = 20

          let fontSize = maxFontSize

          while (fontSize > minFontSize) {
              const currentSize = fontSize * textZoom
              ctx.font = `${currentSize}px "${FONT_NAME}"`

              const lh = currentSize * lineSpacing * stretchY
              const widthFits = lines.every(t => ctx.measureText(t).width * stretchX + extra * stretchX <= areaWidth)
              const heightFits = lines.length * lh <= areaHeight

              if (widthFits && heightFits) break

              fontSize -= 2
          }

          const finalFontSize = fontSize * textZoom

          ctx.font = `${finalFontSize}px "${FONT_NAME}"`
          ctx.fillStyle = '#18362F'
          ctx.strokeStyle = '#18362F'
          ctx.lineJoin = 'round'
          ctx.lineWidth = boldMode === 'tebal' ? boldSize * 2 : 0
          ctx.globalAlpha = 1
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'

          const lineHeight = finalFontSize * lineSpacing * stretchY
          const totalHeight = lines.length * lineHeight
          const startY = centerY - totalHeight / 2 + lineHeight / 2

          lines.forEach((text, i) => {
              const y = startY + i * lineHeight
              ctx.save()
              ctx.translate(centerX, y)
              ctx.scale(stretchX, stretchY)
              if (boldMode === 'tebal') ctx.strokeText(text, 0, 0)
              ctx.fillText(text, 0, 0)
              ctx.restore()
          })

          const output = await canvas.encode('jpeg', 95)

          await rawSock(sock).sendMessage(m.chat, {
              image: output,
              mimetype: 'image/jpeg'
          }, { quoted: m })

          await react(sock, m, '✅')
      } catch (e) {
          await react(sock, m, '☢')
          m.reply('❌ Gagal membuat gambar. Coba lagi nanti.')
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)