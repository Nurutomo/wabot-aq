// Adaptasi dari RYO-YAMADA-MD (GPL-3.0-or-later) plugins/downloader/ig3.js
// untuk wabot-aq v2.7.0 (Baileys 7, CommonJS) — 2026-11-28.
// Perubahan:
// - ESM (export default) -> CommonJS (module.exports); command dipertahankan
//   /^(ig(dl)?)$/i seperti file lama, bukan ig3/igdl3.
// - Parsing disesuaikan dengan bentuk respon LIVE api.nexray.eu.cc
//   (terverifikasi 2026-11-28 dengan postingan nyata: result.data[] berisi
//   {type, thumbnail, url}, result.author {username, fullname},
//   result.stats {likes, comments}, result.title = caption). Bentuk
//   result.media[] / result.username yang dipakai file sumber TIDAK cocok
//   dengan respon live, jadi tidak dipakai.
// - Blok `annotations` (embeddedMusic + tautan channel WhatsApp) dari file
//   sumber DIBUANG: tidak diperlukan untuk mengunduh, dan akan menempelkan
//   atribusi channel asing pada pesan yang dikirim bot.
// - Pengiriman media dikembalikan ke gaya file lama: conn.sendFile per item
//   dengan caption Nama/Username/Likes/Caption; react via raw socket
//   (conn.sock) seperti plugins/downloader/tiktok.js.
// - Tanpa API key, tanpa dependensi baru (node-fetch sudah ada).
let fetch = require('node-fetch')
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
    let res = await fetch('https://api.nexray.eu.cc/downloader/v2/instagram?url=' + encodeURIComponent(args[0]))
    if (!res.ok) throw 'API error (HTTP ' + res.status + ')'
    let json = await res.json()
    if (!json.status || !json.result || !Array.isArray(json.result.data) || !json.result.data.length) throw json.error || 'Media tidak ditemukan'
    let result = json.result
    let author = result.author || {}
    let stats = result.stats || {}
    let text = [
      author.fullname && `Nama: ${author.fullname}`,
      author.username && `Username: *(@${author.username})*`,
      stats.likes && `${stats.likes} Likes`,
      result.title && `Caption:\n${result.title}`,
    ].filter(Boolean).join('\n') || 'Instagram'
    for (let i = 0; i < result.data.length; i++) {
      let item = result.data[i]
      let url = item.url || item.thumbnail
      if (!url) continue
      let isVideo = item.type === 'video' || item.type === 'mp4'
      await conn.sendFile(m.chat, url, `ig${i + 1}.${isVideo ? 'mp4' : 'jpg'}`, i === 0 ? text : '', m)
    }
    await react('✅')
  } catch (e) {
    await react('❌')
    throw e
  }
}
handler.help = ['ig'].map(v => v + ' <url>')
handler.tags = ['downloader']

handler.command = /^(ig(dl)?)$/i

module.exports = handler
