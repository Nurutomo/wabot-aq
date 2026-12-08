// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 12 Batch A (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later) untuk wabot-aq
// (Baileys 7 + lowdb target). Dipasang via adapter ESM (lib/plugin-compat.js).
// Patch lokal: global.APIs.xrina (tidak ada di target) -> URL hardcode
// https://apiii-xrina.my.id (live, terverifikasi 2026-11-29); m.react dijaga
// (m.react tidak ada di smsg target) -> m.react?.().
const axios = require('axios')

let handler = async (m, { text, usedPrefix, command }) => {
  const input = text?.trim()

  if (!input) {
    return m.reply(
      `Hai! Lagi merasa kurang baik atau ingin curhat?\n\n` +
      `*Contoh:* ${usedPrefix + command} halo, hari ini aku capek dan stres banget`
    )
  }

  await m.react?.('💚')

  try {
    const { data } = await axios.get(`https://apiii-xrina.my.id/ai/feelbetter`, {
      params: { text: input },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      },
      timeout: 60000
    })

    if (!data?.status || !data?.data?.response) {
      throw new Error(data?.message || 'Gagal mendapatkan respon dari FeelBetter AI.')
    }

    await m.reply(data.data.response)
    await m.react?.('✨')
  } catch (e) {
    console.error('[AI FeelBetter Error]:', e)
    await m.react?.('❌')
    throw e.response?.data?.message || e.message || 'Terjadi kesalahan saat mengobrol dengan FeelBetter AI.'
  }
}

handler.help = ['feelbetter <curhat/pesan>']
handler.tags = ['ai']
handler.command = /^(feelbetter|curhat|mentalhealth)$|^fee$|^mntl$/i
handler.limit = true

module.exports = handler