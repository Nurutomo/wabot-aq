// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/maker/watercolortext.js -> plugins/maker/watercolortext.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 12 Batch D 2026-11-29] watercolortext — richbot plugins/maker/watercolortext.js; header+branding donor dibuang; reply di-shim ke m.reply; m.react -> m.react?.().
const { ElysiaRuntime } = require('../../lib/rich-bridge')
const axios = require('axios')
const FormData = require('form-data')
const cheerio = require('cheerio')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "watercolortext",
    alias: ["wate"],
    category: "maker",
    description: "watercolortext <text>",
    usage: ".watercolortext <text>",
    example: ".watercolortext <text>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const EFFECT_URL = 'https://en.ephoto360.com/create-a-watercolor-text-effect-online-655.html'
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/105.0.0.0 Safari/537.36'

  async function ephotoEffect(url, textInput) {
      const formData = new FormData()

      const initialResponse = await axios.get(url, {
          headers: { 'user-agent': UA }
      })

      const $ = cheerio.load(initialResponse.data)

      const token = $('input[name=token]').val()
      const buildServer = $('input[name=build_server]').val()
      const buildServerId = $('input[name=build_server_id]').val()

      formData.append('text[]', textInput)
      formData.append('token', token)
      formData.append('build_server', buildServer)
      formData.append('build_server_id', buildServerId)

      const postResponse = await axios({
          url,
          method: 'POST',
          data: formData,
          headers: {
              'Accept': '*/*',
              'Accept-Language': 'en-US,en;q=0.9',
              'user-agent': UA,
              'cookie': initialResponse.headers['set-cookie']?.join('; '),
              ...formData.getHeaders()
          }
      })

      const $$ = cheerio.load(postResponse.data)
      const formValueInput = JSON.parse($$('input[name=form_value_input]').val())
      formValueInput['text[]'] = formValueInput.text
      delete formValueInput.text

      const { data: finalResponseData } = await axios.post(
          'https://en.ephoto360.com/effect/create-image',
          new URLSearchParams(formValueInput),
          {
              headers: {
                  'user-agent': UA,
                  'cookie': initialResponse.headers['set-cookie'].join('; ')
              }
          }
      )

      return buildServer + finalResponseData.image
  }

  async function handler(m, { sock, prefix, command, text }) {
      const reply = (...a) => m.reply(...a)
      if (!text) {
          return reply(`✨ *WATERCOLOR TEXT*
│ ✦ Masukkan teks yang ingin dibuat!
│ ✦ *Contoh:* ${prefix}${command} wabot-aq`)
      }

      await m.react?.('🕕')

      try {
          const imageUrl = await ephotoEffect(EFFECT_URL, text)

          await sock.sendMessage(m.chat, {
              image: { url: imageUrl },
              caption: `✅ *Watercolor Text*\n\n> Text: ${text}`
          }, { quoted: m })

          await m.react?.('✅')
      } catch (e) {
          await m.react?.('❌')
          await reply(`╭─── ❖ 『 ⚠️ *GAGAL MEMPROSES* 』 ❖\n│ ✦ *Detail:* ${e.message}\n╰──────────────────❖\n_Silakan coba sesaat lagi ya~_`)
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)