// Adaptasi dari xorizn-bot (ISC) src/plugins/tools/gempa.js — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({ sock, msg, from, reply }) -> kontrak target
//   wabot-aq: (m, { conn, text, usedPrefix, command }), m.reply.
// - sock.sendMessage(from, { image, caption }, { quoted: msg }) ->
//   conn.sendMessage(m.chat, { image: Buffer, caption }, { quoted: m }).
// - Tanpa API key. Endpoint: https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json
//   (live, 2026-11-29: HTTP 200, gempa 28 Nov 2026 M4.6) + shakemap image.
const axios = require('axios')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  try {
    const { data } = await axios.get('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', { timeout: 15000 })
    const g = data?.Infogempa?.gempa
    if (!g) throw new Error('Data gempa kosong')

    const caption = [
      '*INFO GEMPA TERKINI*',
      '',
      `▬ *Waktu:* ${g.Tanggal}, ${g.Jam}`,
      `▬ *Magnitudo:* ${g.Magnitude}`,
      `▬ *Kedalaman:* ${g.Kedalaman}`,
      `▬ *Lokasi:* ${g.Coordinates}`,
      `▬ *Wilayah:* ${g.Wilayah}`,
      `▬ *Potensi:* ${g.Potensi}`,
      g.Dirasakan ? `▬ *Dirasakan:* ${g.Dirasakan}` : '',
      '',
      '_Sumber: BMKG_'
    ]
      .filter((l) => l !== undefined && l !== '')
      .join('\n')

    if (g.Shakemap) {
      try {
        const img = await axios.get(`https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}`, { responseType: 'arraybuffer', timeout: 20000 })
        return await conn.sendMessage(m.chat, { image: Buffer.from(img.data), caption }, { quoted: m })
      } catch {}
    }
    await m.reply(caption)
  } catch (e) {
    console.error('[gempa]', e.message || e)
    await m.reply('Gagal mengambil data BMKG. Coba lagi nanti.')
  }
}

handler.help = ['gempa', 'infogempa']
handler.tags = ['info']
handler.command = /^(gempa|infogempa|nfg)$/i
handler.limit = true

module.exports = handler
