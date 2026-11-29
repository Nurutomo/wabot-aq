// Sumber: xorizn-bot (ISC) — src/plugins/downloader/pindl2.js
//   (port dari 'plugin baru', dijalankan lewat runtime classic sumber)
// Lisensi: ISC — lihat LICENSE di repo sumber.
// Diadaptasi ke wabot-aq (CommonJS, kontrak handler target) pada 2026-11-28.
// Perubahan dari sumber:
//   - S.wrap dari lib/engine/core sumber DIBUANG (wrapper runtime xorizn,
//     tidak portable); handler diekspor langsung dengan kontrak target.
//   - Konteks { sock, text, prefix, command, reply } dipetakan ke konteks
//     target { conn, text, usedPrefix, command } + m.reply; react dan kirim
//     media memakai raw socket (conn.sock) seperti plugins/downloader/tiktok.js.
//   - global.namaBot tidak ada di target → fallback 'wabot-aq'.
// Perilaku: unduh gambar/video kualitas HD dari tautan Pinterest (pin.it /
// pinterest.com/pin/...) lewat pinterestdownloader.io; video dikirim sebagai
// video, gambar dikirim sebagai gambar (URL dipaksa ke /originals/).
const axios = require('axios')

const formatBytes = (bytes) => {
  if (!bytes || isNaN(bytes) || bytes === 0) return '-'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

async function pinterestDownload(url) {
  try {
    const api = 'https://pinterestdownloader.io/frontendService/DownloaderService'
    const { data } = await axios.get(api, {
      params: { url },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      },
      timeout: 25000
    })
    return data
  } catch (e) {
    return { error: e.response?.data?.message || e.message || e }
  }
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  const pfx = usedPrefix || '.'
  const botName = global.namaBot || 'wabot-aq'
  const input = text || (m.quoted && (m.quoted.text || m.quoted.caption))

  if (!input) {
    return m.reply(
      `📥 *PINTEREST DOWNLOADER*\n\n` +
      `Unduh gambar atau video kualitas HD dari Pinterest.\n\n` +
      `*Contoh Penggunaan:*\n` +
      `• \`${pfx + command} https://pin.it/xxxxxx\`\n` +
      `• \`${pfx + command} https://id.pinterest.com/pin/xxxxxx/\`\n` +
      `• Balas tautan Pinterest dengan \`${pfx + command}\``
    )
  }

  const urlMatch = input.trim().match(/https?:\/\/(?:[a-zA-Z0-9-]+\.)?pinterest\.(?:com|[a-z]{2,3})\/pin\/\S+|https?:\/\/pin\.it\/\S+/i)
  if (!urlMatch) {
    return m.reply('❌ URL Pinterest tidak valid. Pastikan format link pin.it atau pinterest.com')
  }

  await react('⏳')

  try {
    const res = await pinterestDownload(urlMatch[0])

    if (res.error) {
      throw new Error(res.error)
    }

    const medias = res.medias || res.data || []
    if (!Array.isArray(medias) || medias.length === 0) {
      throw new Error('Media tidak ditemukan atau tautan tidak dapat diproses.')
    }

    const mp4 = medias.filter(v => v.extension === 'mp4' || v.url?.includes('.mp4') || v.type === 'video')

    if (mp4.length > 0) {
      // Urutkan video dari ukuran file atau kualitas terbesar (HD)
      mp4.sort((a, b) => (b.size || 0) - (a.size || 0))
      const targetVid = mp4[0]

      const caption = [
        '📥 *PINTEREST VIDEO DOWNLOADED (HD)*',
        '',
        `• 🎥 *Kualitas:* ${targetVid.quality || 'HD / 1080p'}`,
        `• 💾 *Ukuran:* ${formatBytes(targetVid.size)}`,
        '',
        `© ${botName}`
      ].join('\n')

      await sock.sendMessage(
        m.chat,
        {
          video: { url: targetVid.url },
          caption
        },
        { quoted: m }
      )
    } else {
      // Filter gambar dan ambil kualitas/ukuran tertinggi
      const images = medias.filter(v => v.extension === 'jpg' || v.extension === 'png' || v.type === 'image')
      if (images.length > 0) {
        images.sort((a, b) => (b.size || 0) - (a.size || 0))
      }

      let img = images[0] || medias[0]
      if (!img?.url) throw new Error('URL gambar tidak valid.')

      // Paksa URL gambar ke kualitas asli (originals / HD) jika merupakan CDN Pinterest
      let hdImageUrl = img.url.replace(/\/(?:236x|474x|564x|736x)\//, '/originals/')

      const caption = [
        '📥 *PINTEREST IMAGE DOWNLOADED (HD)*',
        '',
        `• 🖼️ *Kualitas:* Ultra HD / Original`,
        '',
        `© ${botName}`
      ].join('\n')

      await sock.sendMessage(
        m.chat,
        {
          image: { url: hdImageUrl },
          caption
        },
        { quoted: m }
      )
    }

    await react('✨')
  } catch (e) {
    console.error('[PINDL ERROR]:', e)
    await react('❌')
    return m.reply(`❌ Gagal mengunduh media Pinterest: ${e.message || e}`)
  }
}

handler.help = ['pindl2 <link>', 'pindownload2 <link>', 'pinterestdl2 <link>']
handler.tags = ['downloader']
handler.command = /^(pindl2|pindownload2|pinterestdl2|pi|pint)$/i
handler.limit = true

module.exports = handler
