// Sumber: xorizn-bot (ISC) — src/engine/aurora/plugins/download/tiktokdldoc.js
// Lisensi: ISC — lihat LICENSE di repo sumber.
// Diadaptasi ke wabot-aq (CommonJS, kontrak handler target) pada 2026-11-28.
// Perubahan dari sumber:
//   - Helper undici `f` (src/lib/undici) diganti axios (sudah tersedia di
//     target); perilaku sama: GET JSON, gagal bila status >= 400.
//   - interactiveButtons (quick_reply) DIBUANG: tidak ada preseden pemakaian
//     di plugin target dan Baileys rc14 target belum terbukti menanganinya
//     di dalam pesan dokumen; diganti baris teks petunjuk ke .ttmusic dan
//     .tiktok di caption (id tombol sumber juga menunjuk .ttmp3 yang tidak
//     ada di target — diganti .ttmusic yang ditambahkan di wave ini).
//   - Handler aurora (m, { sock }) dengan m.text/m.prefix/m.reply/m.react
//     dipetakan ke kontrak target (m, { conn, text, usedPrefix }); react dan
//     kirim dokumen memakai raw socket (conn.sock) seperti
//     plugins/downloader/tiktok.js.
//   - Endpoint api-faa.my.id tercatat live-gated (403 di root) saat audit;
//     endpoint spesifik /faa/tiktok belum terverifikasi hidup — bila gagal,
//     plugin membalas pesan error apa adanya.
// Perilaku: unduh video TikTok dan kirim sebagai dokumen .mp4.
const axios = require('axios')

async function fetchTikTok(url) {
  const { data } = await axios.get(
    `https://api-faa.my.id/faa/tiktok?url=${encodeURIComponent(url)}`,
    { timeout: 30000 }
  )
  return data
}

let handler = async (m, { conn, args, text, usedPrefix }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  const url = (text || (args || []).join(' ')).trim()
  const pfx = usedPrefix || '.'

  if (!url) {
    await react('❌')
    return m.reply(`📌 Contoh: *${pfx}ttdoc https://vt.tiktok.com/...*`)
  }

  await react('🕕')

  try {
    const res = await fetchTikTok(url)
    if (!res?.status) return m.reply('❌ *Gomen ne~* Gagal mengambil data~ 🥺')

    const result = res.result

    const videoUrl =
      result?.alternatives?.hd ||
      result?.alternatives?.selected ||
      result?.data

    if (!videoUrl) return m.reply('❌ *Gomen ne~* URL video tidak ditemukan di response API~ 🥺')

    await sock.sendMessage(m.chat, {
      document: { url: videoUrl },
      fileName: (result.title || 'Tiktok_auroraai') + '.mp4',
      mimetype: 'video/mp4',
      caption: `
🌸✨ *xorizn-bot Downloader (Doc)* ✨🌸

> 🎬 ${result.title || 'TikTok Video'}
> ⏱ ${result.duration}
> 👤 ${result.author?.nickname || '-'}

🎵 Audio (MP3): ${pfx}ttmusic ${url}
📥 Download Video: ${pfx}tiktok ${url}
      `.trim()
    }, { quoted: m })

    await react('✅')
  } catch (e) {
    console.error('[TTDOC] Error:', e)
    await react('❌')
    m.reply('Coba lagi nanti atau pakai ' + pfx + 'tt2')
  }
}

handler.help = ['tiktokdldoc <url>', 'tiktokdoc <url>', 'ttdoc <url>']
handler.tags = ['downloader']
handler.command = /^(tiktokdldoc|tiktokdoc|ttdoc|tikt|tk)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
