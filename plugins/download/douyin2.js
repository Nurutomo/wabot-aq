// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/download/douyin2.js -> plugins/download/douyin2.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const fetch = require('node-fetch')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "douyin2",
    alias: ["douy"],
    category: "download",
    description: "douyin2",
    usage: ".douyin2",
    example: ".douyin2",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { conn, args }) {
    if (!args[0]) {
      return m.reply('Masukkan link Douyin!\n\nContoh:\n.douyin https://v.douyin.com/xxxxx')
    }

    try {
      let url = encodeURIComponent(args[0])
      let api = `https://api-faa.my.id/faa/douyin-down?url=${url}`

      let res = await fetch(api)
      let json = await res.json()

      if (!json.status || !json.result) {
        throw 'Gagal mengambil data Douyin'
      }

      let data = json.result
      let title = data.title || '-'
      let thumbnail = data.thumbnail
      let medias = data.medias || []

      let video = medias.find(v => v.type === 'video')

      if (!video?.url) {
        return m.reply('Video tidak ditemukan')
      }

      let caption = `
*DOUYIN DOWNLOADER*

📌 *Judul:* ${title}
`.trim()

      let thumbBuffer = null
      if (thumbnail) {
        let t = await fetch(thumbnail)
        thumbBuffer = await t.buffer()
      }

      await conn.sendMessage(m.chat, {
        video: { url: video.url },
        caption,
        jpegThumbnail: thumbBuffer
      }, { quoted: m })
    } catch (e) {
      console.error(e)
      m.reply('Terjadi kesalahan saat mengambil video')
    }
  }
module.exports = wrapRichbot(pluginConfig, handler)