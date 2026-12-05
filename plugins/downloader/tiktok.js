// Perbaikan 2026-12-02: video TikTok diunduh via yt-dlp, bukan link_dl1 Jaky.
// ALASAN: link_dl1 (CDN v16-webapp-prime.us.tiktok.com) kena HTTP 403 dari VPS
// walau pakai Referer + UA browser — kemungkinan CDN memblokir IP datacenter
// atau signature URL terikat IP peminta (server Jaky). yt-dlp terbukti live
// dari VPS 2026-12-02 (video vt.tiktok.com → mp4 2 MB dalam ~9 dtk).
// Metadata (nama + caption) tetap dari Jaky — endpoint-nya jalan normal.
// Perbaikan 2026-12-04: postingan FOTO TikTok (slide/carousel, URL /photo/).
// - yt-dlp TIDAK mendukung URL /photo/ (terbaru 2026.11.23 pun "Unsupported URL").
// - Jaky untuk postingan foto sering mengembalikan type:"video", images:[],
//   link_dl1 = file AUDIO (musik postingan, bukan video), cover = thumbnail
//   slide pertama (URL mengandung "photomode").
// - Jadi: jangan panggil yt-dlp untuk postingan foto. Kirim cover + musiknya,
//   dengan pesan jelas bahwa slide lengkapnya tidak bisa diambil.
// - Scrape langsung halaman TikTok dari VPS juga tidak bisa (halaman
//   challenge/captcha, tidak ada URL gambar di HTML).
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
    let { name, caption, link_dl1, cover, images, live, type } = json.result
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
    // Postingan foto tapi Jaky tidak mengembalikan slide (images kosong).
    // Ciri: cover mengandung "photomode". yt-dlp tidak bisa menangani
    // URL /photo/, jadi kirim cover + musiknya saja dengan penjelasan.
    if (cover && cover.includes('photomode')) {
      let note = txt + '\n\n⚠️ Ini postingan *foto* (slide), bukan video. Slide lengkapnya nggak bisa diambil — ini cover-nya aja (slide pertama).'
      await conn.sendFile(m.chat, cover, 'tiktok_cover.webp', note, m)
      if (link_dl1) {
        try {
          await conn.sendFile(m.chat, link_dl1, 'tiktok_music.m4a', '🎵 Musik postingan', m)
        } catch {}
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
      } catch (e) {
        // yt-dlp tidak mendukung URL ini (mis. postingan foto /photo/ yang
        // lolos dari deteksi di atas). Beri pesan yang jelas, bukan error mentah.
        let msg = String((e && e.message) || e || '')
        if (/Unsupported URL/i.test(msg)) {
          throw 'Ini postingan foto (slide) TikTok, bukan video — .tt belum bisa download slide foto. Coba link video TikTok biasa.'
        }
        throw e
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
