// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Stage 12 Batch C (2026-11-29): adaptasi dari RYO-YAMADA-MD plugins/ai/algolia.js.
// - Hapus m.react (tidak ada di smsg target).
// - global.APIs.xrina tidak ada di target: base URL ditulis langsung
//   (https://apiii-xrina.my.id — URL publik, bukan secret; terverifikasi
//   live 2026-11-29: HTTP 200 + jawaban bermakna).
const axios = require('axios')

const XRINA = 'https://apiii-xrina.my.id'

let handler = async (m, { text, usedPrefix, command }) => {
  const input = text?.trim()

  if (!input) {
    return m.reply(
      `*Format salah!*\n\n` +
      `Ketik pertanyaan atau pencarian dokumen:\n` +
      `*${usedPrefix + command} <pertanyaan>*\n\n` +
      `*Contoh:* ${usedPrefix + command} cara integrasi Algolia DocSearch`
    )
  }

  try {
    const { data } = await axios.get(`${XRINA}/ai/algolia`, {
      params: { text: input },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      },
      timeout: 60000
    })

    if (!data?.status || !data?.data?.answer) {
      throw new Error(data?.message || 'Gagal mendapatkan respon dari Algolia AI.')
    }

    let replyText = data.data.answer

    if (Array.isArray(data.data.suggestions) && data.data.suggestions.length > 0) {
      replyText += '\n\n💡 *Saran Pertanyaan:*\n' + data.data.suggestions.map(s => `• ${s}`).join('\n')
    }

    await m.reply(replyText.trim())
  } catch (e) {
    console.error('[AI Algolia Error]:', e)
    throw e.response?.data?.message || e.message || 'Terjadi kesalahan saat menghubungi Algolia AI.'
  }
}

handler.help = ['algolia <pertanyaan>']
handler.tags = ['ai']
handler.command = /^(algolia|docsearch)$|^alg$|^docs$/i
handler.limit = true

module.exports = handler