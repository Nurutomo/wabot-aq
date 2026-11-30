// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/internet/internet-jadwalpuasa.js -> plugins/internet/internet-jadwalpuasa.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch A 2026-11-29] adapter ESM verbatim dari xorizn-bot src/engine/lumen/plugins/internet/internet-jadwalpuasa.js; conn.reply() ada di LegacyClient; api.myquran.com v3 live.
/**
 *  jadwal puasa 
 * -----------------------------
 * Type   : Plugins ESM
 * creator : xorizn-bot
 * Channel : https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R
 Api : https://api.myquran.com
 */
const axios = require('axios');

let handler = async (m, { conn, text, usedPrefix, command }) => {

  if (!text) {
    return conn.reply(
      m.chat,
      `Masukkan nama kota

Contoh:
${usedPrefix + command} tasikmalaya`,
      m
    )
  }

  try {
    const { data: search } = await axios.get(
      `https://api.myquran.com/v3/sholat/kabkota/cari/${encodeURIComponent(text)}`,
      { timeout: 10000 }
    )

    if (!search.data.length) throw 'Kota tidak ditemukan'

    const kota = search.data[0]

    const { data: jadwalRes } = await axios.get(
      `https://api.myquran.com/v3/sholat/jadwal/${kota.id}/today?tz=Asia/Jakarta`,
      { timeout: 10000 }
    )

    const info = jadwalRes.data
    const j = Object.values(info.jadwal)[0]

    const caption = `🌙 *JADWAL PUASA RAMADHAN*

📍 ${info.kabko}
📅 ${j.tanggal}

Imsak : ${j.imsak}
Subuh : ${j.subuh}

Maghrib (Buka Puasa) : ${j.maghrib}`

    conn.reply(m.chat, caption, m)

  } catch (err) {
    console.log(err.message)
    conn.reply(m.chat, 'Kota tidak ditemukan.', m)
  }
}

handler.help = ['jadwalpuasa <kota>']
handler.tags = ['internet']
handler.command = /^jadwalpuasa$|^jsa$/i
handler.limit = false

module.exports = handler;
