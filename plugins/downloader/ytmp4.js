// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
const yts = require('yt-search')
const { saveTube } = require('../../lib/api/scrapers/youtube')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) {
    throw (
      'Contoh:\n' +
      usedPrefix + command + ' https://youtu.be/dQw4w9WgXcQ\n' +
      usedPrefix + command + ' dj remix\n' +
      usedPrefix + command + ' dj remix|720'
    )
  }

  await m.react?.('🕒')

  try {
    let [query, resolusi = '720'] = text.split('|')

    query = query.trim()
    resolusi = resolusi.trim().replace(/[^0-9]/g, '') || '720'

    let url = query

    if (!/^https?:\/\//i.test(query)) {
      const search = await yts(query)
      const video = search.videos[0]

      if (!video) {
        throw 'Video tidak ditemukan.'
      }

      url = video.url
    }

    const data = await saveTube(url, 'video', resolusi)

    if (!data?.downloadUrl) {
      throw new Error('Gagal mendapatkan file video.')
    }

    const caption =
      'Title: ' + (data.title || '-') + '\n' +
      'Duration: ' + (data.duration || '-') + '\n' +
      'Quality: ' + (data.quality || resolusi) + 'p'

    await conn.sendMessage(m.chat, {
      video: { url: data.downloadUrl },
      caption: caption,
      mimetype: 'video/mp4'
    }, { quoted: m })

    await m.react?.('✅')

  } catch (e) {
    console.error(e)
    await m.react?.('❌')
    throw e.message || String(e)
  }
}

handler.help = ['playvid']
handler.tags = ['downloader']
handler.command = /^playvid$|^pld$/i
handler.limit = true

module.exports = handler