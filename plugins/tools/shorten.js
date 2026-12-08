// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/shorten.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { args, usedPrefix });
// axios sudah ada di target. Host https://tinyurl.com/api-create.php diverifikasi live
// (HTTP 200, 2026-11-29).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const axios = require('axios')

let handler = async (m, { args, usedPrefix }) => {
  const url = (args || []).join(' ').match(/https?:\/\/\S+/i)?.[0]
  if (!url) return m.reply(`Contoh: ${usedPrefix}shorten https://example.com/halaman/panjang`)
  try {
    // Catatan: axios { params } ditolak tinyurl (HTTP 400), tapi URL query inline lolos (200).
    const { data } = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`, { timeout: 15000 })
    if (!/^https?:\/\//.test(String(data))) throw new Error('bad')
    m.reply(`*LINK PENDEK*\n\n${String(data).trim()}`)
  } catch {
    m.reply('Gagal memendekkan link. Coba lagi nanti.')
  }
}
handler.help = ['shorten <link>', 'short <link>', 'tinyurl <link>']
handler.tags = ['tools']
handler.command = /^(shorten|short|tinyurl|shor|tiny)$/i

module.exports = handler
