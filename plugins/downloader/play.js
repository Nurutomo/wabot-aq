// limit dihapus 2026-11-29 atas permintaan owner: file selalu dikirim, tanpa batas ukuran
// H.264 otomatis 2026-11-29: lib/y2mate.js mengembalikan `file` (path lokal
// hasil transcode AV1→H.264) bila video sumber bukan h264; file temp
// dihapus setelah terkirim (finally) agar tidak menumpuk di /tmp.
let fs = require('fs')
let yts = require('yt-search')
let fetch = require('node-fetch')
const { servers, yta, ytv } = require('../../lib/y2mate')
// Stage 8 Batch A (2026-11-29): alias playaudio + putar ditambahkan ke plugin
// .play yang sudah ada. Implementasi xorizn src/plugins/downloader/play.js
// (playaudio/putar) TIDAK disalin: fungsinya duplikat .play ini (cari YouTube
// lalu kirim audio via y2mate), dan ia butuh lib/youtube + lib/mediadl xorizn
// yang tidak ada di target + yt-dlp (tidak terpasang di VPS) sebagai fallback.
// API azbry-nya sempat dites live (ytplay2 200) tapi tidak diperlukan.
let handler = async (m, { conn, command, text, isPrems, isOwner }) => {
  const react = async (emoji) => {
    try {
      const sock = (conn && conn.sock) || conn
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  try {
    await react('⏳')
    if (!text) throw 'Cari apa?'
    let chat = global.db.data.chats[m.chat]
    let results = await yts(text)
    let vid = results.all.find(video => video.seconds < 3600)
    if (!vid) throw 'Video/Audio Tidak ditemukan'
    let isVideo = /2$/.test(command)
    let yt = false
    let usedServer = servers[0]
    for (let i in servers) {
      let server = servers[i]
      try {
        yt = await (isVideo ? ytv : yta)(vid.url, server)
        usedServer = server
        break
      } catch (e) {
        m.reply(`Server ${server} error!${servers.length >= i + 1 ? '' : '\nmencoba server lain...'}`)
      }
    }
    if (yt === false) throw 'Semua server tidak bisa :/'
    let { dl_link, file, thumb, title, filesize, filesizeF } = yt
    let isLimit = false // limit dihapus 2026-11-29 atas permintaan owner
    await conn.sendFile(m.chat, thumb, 'thumbnail.jpg', `
*Title:* ${title}
*Filesize:* ${filesizeF}
*Source:* ${vid.url}
*${isLimit ? 'Pakai ': ''}Link:* ${dl_link}
*Server y2mate:* ${usedServer}
`.trim(), m)
    let _thumb = {}
    try { if (isVideo) _thumb = { thumbnail: await (await fetch(thumb)).buffer() } }
    catch (e) { }
    try {
      if (!isLimit) await conn.sendFile(m.chat, file || dl_link, title + '.mp' + (3 + /2$/.test(command)), `
*Title:* ${title}
*Filesize:* ${filesizeF}
*Source:* ${vid.url}
*Server y2mate:* ${usedServer}
`.trim(), m, false,  {
      ..._thumb,
      asDocument: chat.useDocument
    })
    } finally {
      if (file) { try { fs.unlinkSync(file) } catch {} }
    }
    await react('✅')
  } catch (e) {
    await react('❌')
    throw e
  }
}
handler.help = ['play', 'play2', 'playaudio', 'putar'].map(v => v + ' <pencarian>')
handler.tags = ['downloader']
handler.command = /^(play2?|playaudio|putar|pl)$/i

handler.exp = 0
handler.limit = true

module.exports = handler
