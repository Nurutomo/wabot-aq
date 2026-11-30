// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch A 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchA.md).
// m.react -> m.react?.; global.fstatus (tidak ada di target) -> m sebagai quoted.
// '../../lib/core/sticker.js' dipenuhi shim RYO (lihat tiktoksticker.js).
const { sticker } = require('../../lib/sticker.js')

let handler = async (m, { conn, text }) => {
  if (m.quoted && m.quoted.text) text = m.quoted.text || 'hai'
  else if (!text && !m.quoted) return m.reply('reply / masukan teks')

  try {
    await m.react?.('🕒')

    const url = `https://aqul-brat.hf.space?text=${encodeURIComponent(text)}`
    const pack = global.stickpack || global.namebot || 'Sticker Pack'
    const author = global.stickauth || global.author || 'Bot'
    let stiker = await sticker(false, url, pack, author)

    if (stiker) {
      await conn.sendFile(m.chat, stiker, '', '', m)
      await m.react?.('✅')
    } else {
      await m.react?.('❌')
    }
  } catch (e) {
    await m.react?.('❌')
    throw e
  }
}

handler.help = ['bratimg']
handler.tags = ['sticker']
handler.command = /^(bratimg|brg)$/i
handler.limit = true
handler.register = false
handler.group = false

module.exports = handler