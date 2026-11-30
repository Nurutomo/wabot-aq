// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Stage 12 Batch C (2026-11-29): adaptasi dari RYO-YAMADA-MD plugins/ai/clara.js.
// - Hapus m.react (tidak ada di smsg target).
// - global.APIs.xrina tidak ada di target: base URL ditulis langsung
//   (https://apiii-xrina.my.id — URL publik, bukan secret; terverifikasi
//   live 2026-11-29: HTTP 200 + jawaban Clara bermakna).
const axios = require('axios')

const XRINA = 'https://apiii-xrina.my.id'

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const input = text?.trim()

  if (!input) {
    return m.reply(
      `Halo! Aku Clara 🥰\n\n` +
      `*Contoh:* ${usedPrefix + command} halo Clara, hari ini aku capek banget`
    )
  }

  try {
    const { data } = await axios.get(`${XRINA}/ai/clara`, {
      params: { text: input },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      },
      timeout: 60000
    })

    if (!data?.status || !data?.data?.response) {
      throw new Error(data?.message || 'Gagal mendapatkan respon dari Clara.')
    }

    await m.reply(data.data.response)
  } catch (e) {
    console.error('[AI Clara Error]:', e)
    throw e.response?.data?.message || e.message || 'Terjadi kesalahan saat mengobrol dengan Clara.'
  }
}

handler.help = ['clara <teks>']
handler.tags = ['ai']
handler.command = /^(clara)$/i
handler.limit = true

module.exports = handler