// plugins/downloader/twitter.js — backend diganti 2026-11-29: xteam (butuh API key)
//   -> sssx.io tanpa key via lib/xdl.js (diadaptasi dari scraper WILLzzz Termux,
//   paste-an user 2026-11-29). Backup backend lama: twitter.js.bak.xteam
// Command .twitter + alias .x (alias bebas — tidak ada plugin lain yang memakai command `x`).
// Video diunduh ke file lokal dulu (link ssscdn.io butuh header Referer sssx.io,
// tanpa Referer stream-nya gagal) lalu dikirim; bila bukan H.264, ditranscode
// otomatis agar bisa jadi Status WhatsApp (pola yang sama dengan .ytmp4).
// Kualitas: terbesar dengan lebar <= 1920 (1080p), konsisten dengan standar .ytmp4.
let fs = require('fs')
const { xdl, pickBest, fetchToH264 } = require('../../lib/xdl')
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
    let link = args[0].trim()
    if (!/^https?:\/\/(?:www\.|mobile\.|m\.)?(?:twitter\.com|x\.com)\/[^/]+\/status\/\d+/i.test(link)) throw 'Link X/Twitter tidak valid'
    let { downloads } = await xdl(link)
    if (!downloads.length) throw 'Video tidak ditemukan di post itu'
    let best = pickBest(downloads)
    let file = await fetchToH264(best.url, 'tw')
    try {
      let size = fs.statSync(file).size
      let sizeF = size >= 1024 * 1024 ? (size / (1024 * 1024)).toFixed(2) + ' MB' : (size / 1024).toFixed(0) + ' KB'
      await conn.sendFile(m.chat, file, 'twitter.mp4', `
*Quality:* ${best.width}x${best.height}
*Filesize:* ${sizeF}
*Source:* ${link}
  `.trim(), m)
    } finally {
      try { fs.unlinkSync(file) } catch {}
    }
    await react('✅')
  } catch (e) {
    await react('❌')
    throw e
  }
}
handler.help = ['twitter', 'x'].map(v => v + ' <url>')
handler.tags = ['downloader']
handler.command = /^(twitter|x|tw)$/i
handler.limit = true

module.exports = handler
