// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/anime/anime-bluearchive.js -> plugins/anime/anime-bluearchive.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch D 2026-11-29] anime-bluearchive — xorizn lumen plugins/anime/anime-bluearchive.js; global.wait tak ada di target -> teks literal; kata 'bluearchive' DIPANGKAS dari regex (dipakai RYO bluearchive.js yang dipertahankan — sumber siputzx live); sisa baimg + blue-archive; raw.githubusercontent.com/rynxzyy/blue-archive-r-img links.json HTTP 200.

let handler = async (m, { conn }) => {
  await conn.reply(m.chat, '⏳ Tunggu sebentar...', m)

  try {
    let res = await fetch('https://raw.githubusercontent.com/rynxzyy/blue-archive-r-img/refs/heads/main/links.json')
    if (!res.ok) throw await res.text()

    let data = await res.json()
    if (!Array.isArray(data) || data.length === 0) throw 'Gambar tidak ditemukan'

    let img = data[Math.floor(Math.random() * data.length)]

    await conn.sendFile(m.chat, img, 'blue-archive.jpg', '✨ _Random Blue Archive_', m)
  } catch (e) {
    console.error(e)
    m.reply('❌ Terjadi kesalahan: ' + e)
  }
}

handler.help = ['bluearchive']
handler.tags = ['anime']
handler.command = /^(baimg|blue-archive|blue)$/i
handler.limit = false

module.exports = handler;
