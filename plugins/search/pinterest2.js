// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch D 2026-11-29] pinterest2 — adaptasi RYO-YAMADA-MD/plugins/search/pinterest2.js.
// Carousel/Button global sumber tidak ada di target -> kirim maks. 5 gambar langsung.
// Scraper: plugins-foreign/RYO-YAMADA-MD/lib/scrape/pinterest.js (salinan lib sumber).
const pinterest = require('../../lib/api/scrapers/pinterest')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text?.trim()) {
    return m.reply(
      `Masukkan kata kunci pencarian.\n\nContoh: *${usedPrefix + command} ryo yamada anime*`
    )
  }

  await m.react?.('🕒')

  try {
    const { results } = await pinterest.search(text.trim())

    if (!results?.length) {
      await m.react?.('❌')
      return m.reply('Hasil Pinterest tidak ditemukan.')
    }

    const items = results.slice(0, 5)

    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      const imageUrl = item.image || item.thumb
      const title = item.title || 'Pinterest Image'
      const caption =
        `*Pinterest Search* (${i + 1}/${items.length})\n\n` +
        `*Query* : ${text.trim()}\n` +
        `*Title* : ${title}\n` +
        `*Author* : ${item.author || '-'}\n` +
        `${item.url || imageUrl}`
      await conn.sendMessage(m.chat, { image: { url: imageUrl }, caption }, { quoted: m })
    }

    await m.react?.('✅')
  } catch (e) {
    console.error('[Pinterest Search]', e)
    await m.react?.('❌')
    await m.reply(`Gagal mencari Pinterest:\n${e.message || 'Terjadi kesalahan.'}`)
  }
}

handler.help = ['pinterest2 <query>']
handler.tags = ['search']
handler.command = /^(pin2|pinterest2|pi2)$/i
handler.register = false
handler.limit = true

module.exports = handler