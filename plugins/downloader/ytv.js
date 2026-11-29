// limit dihapus 2026-11-29 atas permintaan owner: file selalu dikirim, tanpa batas ukuran
// H.264 otomatis 2026-11-29: lib/y2mate.js mengembalikan `file` (path lokal
// hasil transcode AV1→H.264) bila video sumber bukan h264; file temp
// dihapus setelah terkirim (finally) agar tidak menumpuk di /tmp.
let fs = require('fs')
let fetch = require('node-fetch')
const { servers, ytv } = require('../../lib/y2mate')
let handler = async (m, { conn, args, isPrems, isOwner }) => {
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
    if (!args || !args[0]) throw 'Uhm... urlnya mana?'
    let chat = global.db.data.chats[m.chat]
    let server = (args[1] || servers[0]).toLowerCase()
    let { dl_link, file, thumb, title, filesize, filesizeF} = await ytv(args[0], servers.includes(server) ? server : servers[0])
    let isLimit = false // limit dihapus 2026-11-29 atas permintaan owner
    await conn.sendFile(m.chat, thumb, 'thumbnail.jpg', `
*Title:* ${title}
*Filesize:* ${filesizeF}
*${isLimit ? 'Pakai ': ''}Link:* ${dl_link}
`.trim(), m)
    let _thumb = {}
    try { _thumb = { thumbnail: await (await fetch(thumb)).buffer() } }
    catch (e) { }
    try {
      if (!isLimit) await conn.sendFile(m.chat, file || dl_link, title + '.mp4', `
*Title:* ${title}
*Filesize:* ${filesizeF}
`.trim(), m, false, {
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
handler.help = ['mp4','v',''].map(v => 'yt' + v + ` <url> [server: ${servers.join(', ')}]`)
handler.tags = ['downloader']
handler.command = /^yt(v|mp4)?$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false

handler.fail = null
handler.exp = 0
handler.limit = true

module.exports = handler
