// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adapted for wabot-aq — Stage 15 Batch C (2026-11-29). Source: RYO-YAMADA-MD (GPL-3.0-or-later).
const scraper = require('@zenaveline/scraper')

const yt = new scraper.savetube()

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) {
    return m.reply(`Contoh:
${usedPrefix + command} https://youtu.be/dQw4w9WgXcQ`)
  }

  await m.react?.('🕒')

  try {
    const res = await yt.download(text, 'mp3')

    if (!res.status) {
      throw res.msg || res.error || 'Gagal mengunduh audio.'
    }

    const caption = `*\`YouTube MP3\`*

✿ Title : ${res.title}
✿ Format : MP3
✿ Duration : ${res.duration} detik`

    await conn.sendFile(
      m.chat,
      res.thumb,
      'thumbnail.jpg',
      caption,
      m
    )

    await conn.sendMessage(
      m.chat,
      {
        audio: { url: res.dl },
        mimetype: 'audio/mpeg',
        fileName: `${res.title}.mp3`
      },
      { quoted: m }
    )

    await m.react?.('✅')
  } catch (e) {
    console.error(e)
    await m.react?.('❌')
    throw String(e?.message || e)
  }
}

handler.help = ['ytmp3v3']
handler.tags = ['downloader']
handler.command = /^ytmp3v3$|^ytmp$/i
handler.limit = true

module.exports = handler