// [Stage 15 Batch D 2026-11-29] brathd — RYO-YAMADA-MD plugins/sticker/brathd.js (GPL-3.0-or-later).
// Catatan path: JSON batch menulis 'plugins/maker/brathd.js', tapi berkas sumber sebenarnya
// ada di 'plugins/sticker/brathd.js' (repo audit RYO) — dipakai jalur yang benar.
// Adaptasi dari sumber:
// - Import '../../lib/core/sticker.js' DIPERTAHANKAN: shim plugins-foreign/RYO-YAMADA-MD/
//   lib/core/sticker.js sudah memetakan ke lib/sticker.js target (Stage 13).
// - 'global.stickpack'/'global.namebot'/'global.stickauth' tidak ada di target
//   -> 'global.packname'/'global.author'.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - '@zenaveline/scraper' terverifikasi mengekspor 'brat' di VPS.
import scraper from '@zenaveline/scraper'
import { sticker } from '../../lib/core/sticker.js'

let handler = async (m, { conn, text }) => {
  const react = async (emoji) => {
    try {
      const raw = (conn && conn.sock) || conn
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  if (m.quoted?.text) text = m.quoted.text
  if (!text) return m.reply('Reply / masukan teks')

  try {
    await react('🕜')

    const buffer = await scraper.brat({
      text,
      theme: 'white',
      blur: 0
    })

    const stiker = await sticker(
      buffer,
      false,
      global.packname || 'Sticker Pack',
      global.author || 'Bot'
    )

    if (!stiker) throw new Error('Gagal membuat sticker.')

    await conn.sendFile(m.chat, stiker, 'brathd.webp', '', m)
    await react('✅')
  } catch (e) {
    await react('❌')
    throw e
  }
}

handler.help = ['brathd <teks>']
handler.tags = ['sticker']
handler.command = /^brathd$/i
handler.limit = true
handler.register = false
handler.group = false

export default handler
