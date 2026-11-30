// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/aidetect.js -> plugins/tools/aidetect.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch C 2026-11-29] ElysiaRuntime.pickMedia tidak ada di shim target -> pickMedia lokal (quoted/self + download); reactTo lokal via raw sock; reply tidak ada di ctx -> m.reply.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')
const FormData = require('form-data')

// pickMedia tidak ada di shim ElysiaRuntime target -> implementasi lokal:
// gambar dari pesan sendiri atau yang di-reply, beserta mime + download().
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pickMedia = (m) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || ''
  if (!mime) return null
  return { mime, download: () => q.download() }
}
// reactTo dibuat lokal supaya konsisten (m.react tidak ada di smsg target):
// reaksi via raw sock.
const reactTo = async (sock, m, emoji) => {
  try { await (sock.sock || sock).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const pluginConfig = {
    name: "aidetect",
    alias: ["dtct"],
    category: "tools",
    description: "aidetect",
    usage: ".aidetect",
    example: ".aidetect",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const baseURL = 'https://hivedetect.ai'

  const headers = {
      accept: 'application/json, text/plain, */*',
      origin: baseURL,
      referer: `${baseURL}/new`,
      'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36'
  }

  const persen = (n) => typeof n === 'number' ? (n * 100).toFixed(2) + '%' : 'Tidak tersedia'

  async function handler(m, { sock, prefix, command }) {
      const reply = (...a) => m.reply(...a)
      try {
          const media = pickMedia(m)
          const mime = media?.mime || ''
          if (!/^image\/(jpeg|jpg|png|webp)$/i.test(mime)) {
              return reply(`Reply atau kirim gambar dengan caption *${prefix}${command}*`)
          }

          await reactTo(sock, m, '⏳')
          const buffer = await media.download()
          if (!buffer?.length) throw new Error('Gagal mengunduh gambar.')

          const form = new FormData()
          form.append('media', buffer, { filename: `image.${mime.split('/')[1]}`, contentType: mime })

          const upload = await axios.post(`${baseURL}/api/v1/upload`, form, {
              headers: { ...headers, ...form.getHeaders() },
              timeout: 120000,
              maxBodyLength: Infinity
          })

          const key = upload.data?.data?.short_key
          if (!key) throw new Error('Gagal mengunggah gambar.')

          const { data } = await axios.get(`${baseURL}/json/${key}.json`, { headers, timeout: 60000 })
          const classes = data?.visual?.status?.[0]?.response?.output?.[0]?.classes
          if (!Array.isArray(classes)) throw new Error('Hasil deteksi belum tersedia, coba lagi sebentar lagi.')

          const ai = classes.find(v => v.class === 'ai_generated')?.score
          const human = classes.find(v => v.class === 'not_ai_generated')?.score
          const deepfake = classes.find(v => v.class === 'deepfake')?.score

          const hasil = typeof ai === 'number' && typeof human === 'number'
              ? (ai > human ? 'Kemungkinan gambar dibuat oleh AI.' : 'Kemungkinan gambar bukan hasil AI.')
              : 'Hasil belum dapat disimpulkan.'

          await reply(
              `*🔍 DETEKSI GAMBAR AI*\n\n` +
              `Status: ${hasil}\n\n` +
              `AI Generated: ${persen(ai)}\n` +
              `Not AI Generated: ${persen(human)}\n` +
              `Deepfake: ${persen(deepfake)}\n\n` +
              `_Hasil berupa estimasi model deteksi, bukan kepastian mutlak._`
          )
          await reactTo(sock, m, '✅')
      } catch (e) {
          await reactTo(sock, m, '❌')
          const detail = typeof e.response?.data === 'string' ? e.response.data.slice(0, 200) : e.message
          reply(`❌ Gagal memeriksa gambar.\n${detail}`)
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)