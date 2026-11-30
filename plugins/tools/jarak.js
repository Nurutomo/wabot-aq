// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/jarak.js -> plugins/tools/jarak.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Top-level await import('axios') (merusak loader require()) -> import statis.
// - global.namebot (tak ada) -> UA tetap 'wabot-aqBot/1.0'.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "jarak",
    alias: [],
    category: "tools",
    description: "jarak <asal | tujuan>",
    usage: ".jarak <asal | tujuan>",
    example: ".jarak <asal | tujuan>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { text }) {
    if (!text || !text.includes('|')) {
      return m.reply(
        `📍 *ESTIMASI JARAK KOTA*\n\n` +
        `Format penggunaan:\n` +
        `• *.jarak asal | tujuan*\n\n` +
        `Contoh:\n` +
        `• *.jarak Jakarta | Bandung*\n` +
        `• *.jarak Surabaya | Yogyakarta*`
      )
    }

    const [from, to] = text.split('|').map(s => s.trim())
    if (!from || !to) return m.reply('❌ Masukkan nama kota asal dan kota tujuan dengan benar!')

    await m.reply(`⏳ Menghitung estimasi rute dari *${from}* ke *${to}*...`)

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(from)}`
      const urlTo = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(to)}`

      const [res1, res2] = await Promise.all([
        axios.get(url, { headers: { 'User-Agent': 'wabot-aqBot/1.0' }, timeout: 10000 }),
        axios.get(urlTo, { headers: { 'User-Agent': `${global.namebot}Bot/1.0` }, timeout: 10000 })
      ])

      if (!res1.data?.[0] || !res2.data?.[0]) {
        return m.reply('❌ Salah satu atau kedua kota tidak ditemukan di peta!')
      }

      const lat1 = parseFloat(res1.data[0].lat)
      const lon1 = parseFloat(res1.data[0].lon)
      const lat2 = parseFloat(res2.data[0].lat)
      const lon2 = parseFloat(res2.data[0].lon)

      const R = 6371
      const dLat = ((lat2 - lat1) * Math.PI) / 180
      const dLon = ((lon2 - lon1) * Math.PI) / 180
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      const d = Math.round(R * c)
      const estHours = (d / 60).toFixed(1)

      await m.reply(
        `╭─── ୨୧ ESTIMASI JARAK ୨୧ ───╮\n` +
        `│ ૮₍˶ᵔ ᵕ ᵔ˶₎ა rute perjalanan!\n` +
        `╰────────────────────────────╯\n\n` +
        `🚩 Asal     : *${res1.data[0].display_name.split(',')[0]}*\n` +
        `🏁 Tujuan   : *${res2.data[0].display_name.split(',')[0]}*\n` +
        `📏 Jarak    : *± ${d.toLocaleString('id-ID')} km* (garis lurus)\n` +
        `🚗 Estimasi : *± ${estHours} jam perjalanan darat*\n\n` +
        `꒰ა ♡ ໒꒱ selamat bepergian dengan aman!`
      )
    } catch (e) {
      await m.reply(`❌ Terjadi kendala saat mengambil data jarak: ${e.message}`)
    }
  }
module.exports = wrapRichbot(pluginConfig, handler)