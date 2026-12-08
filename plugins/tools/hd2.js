// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/tools/hd2.js -> plugins/tools/hd2.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot lumen tools/hd2.js — lib/scrape/upscaler.js (imglarger) disalin ke path relatif yang sama.
const { ImgUpscaler } = require('../../lib/xorizn/upscaler.js');
const axios = require('axios');

let handler = async (m, { conn, args, text }) => {

  let q = m.quoted || m
  let mime = (q.msg || q).mimetype || ''

  let buffer

  try {
    // 🔥 1. Kalau reply gambar / kirim gambar langsung
    if (mime.startsWith('image')) {
      buffer = await q.download()

    // 🔥 2. Kalau kirim URL gambar
    } else if (text && text.startsWith('http')) {
      let res = await axios.get(text, { responseType: 'arraybuffer' })
      buffer = Buffer.from(res.data)

    } else {
      throw 'Kirim/reply gambar atau URL\n\nContoh:\n.hd 2'
    }

    let scale = args[0] == '4' ? 4 : 2

    await m.reply('✨ wait hd...')

    let result = await ImgUpscaler.process(buffer, scale)

    await conn.sendMessage(m.chat, {
      image: { url: result },
      caption: `✨ HD selesai\nScale: ${scale}x`
    }, { quoted: m })

  } catch (e) {
    console.log(e)
    await m.reply('❌ Error:\n' + e)
  }
}

handler.help = ['hdv 2', 'hdv 4']
handler.tags = ['tools']
handler.command = /^hdv$/i
handler.limit = true

module.exports = handler;
