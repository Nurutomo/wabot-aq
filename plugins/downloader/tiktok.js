// Perbaikan 2026-12-02: video TikTok diunduh via yt-dlp, bukan link_dl1 Jaky.
// ALASAN: link_dl1 (CDN v16-webapp-prime.us.tiktok.com) kena HTTP 403 dari VPS
// walau pakai Referer + UA browser — kemungkinan CDN memblokir IP datacenter
// atau signature URL terikat IP peminta (server Jaky). yt-dlp terbukti live
// dari VPS 2026-12-02 (video vt.tiktok.com → mp4 2 MB dalam ~9 dtk).
// Metadata (nama + caption) tetap dari Jaky — endpoint-nya jalan normal.
let fs = require('fs')
let fetch = require('node-fetch')
const { downloadMedia } = require('../../lib/y2mate')
let handler = async (m, { conn, args }) => {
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
    if (!args[0]) throw 'Uhm...url nya mana?'
    let res = await fetch(global.API('xteam', '/dl/tiktok', {
      url: args[0]
    }, 'APIKEY'))
    if (res.status !== 200) throw await res.text()
    let json = await res.json()
    if (!json.status || !json.result) throw json.message || 'Gagal mengambil media'
    let { name, caption, link_dl1, images, live, type } = json.result
    let txt = `
    - *By:* ${name}
    - *Caption:*
    ${caption}
      `.trim()
    if (images && images.length) {
      // Postingan foto / live photo: kirim tiap slide, sertakan pasangan live-nya.
      for (let i = 0; i < images.length; i++) {
        await conn.sendFile(m.chat, images[i], `tiktok_${i + 1}.jpg`, i === 0 ? txt : '', m)
        if (live && live[i]) await conn.sendFile(m.chat, live[i], `tiktok_${i + 1}_live.mp4`, '', m)
      }
      await react('✅')
      return
    }
    if (type === 'video' && link_dl1) {
      // Unduh via yt-dlp (link_dl1 Jaky 403 dari VPS) lalu kirim file lokal.
      let file = null
      try {
        file = await downloadMedia(args[0], { format: 'bv[height<=720]+ba/b[height<=720]/best' })
        await conn.sendFile(m.chat, file, 'tiktok.mp4', txt, m)
      } finally {
        if (file) { try { fs.unlinkSync(file) } catch {} }
      }
      await react('✅')
      return
    }
    throw 'Gagal mengambil url download'
  } catch (e) {
    await react('❌')
    throw e
  }
}
handler.help = ['tiktok', 'tt'].map(v => v + ' <url>')
handler.tags = ['downloader']
handler.limit = 2 // Jaky downloader tetap gratis, biaya limit 2 (keputusan 2026-11-30)

handler.command = /^(tt|tik(tok)?(dl)?|ti)$/i

module.exports = handler
