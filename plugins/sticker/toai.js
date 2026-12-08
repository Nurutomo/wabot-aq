// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/ai/toai.js -> plugins/sticker/toai.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/lumen/plugins/ai/toai.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: tidak ada (m.react sudah opsional `m.react?.`; conn.sendMessage
// gaya Baileys diteruskan apa adanya oleh LegacyClient/buildContent).
let handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply('Reply sticker biasa yang mau dijadiin AI sticker ')

  let q = m.quoted
  let mime = q.mimetype || q.msg?.mimetype || ''

  if (!/webp/i.test(mime)) {
    return m.reply('Reply sticker webp yaa')
  }

  try {
    await m.react?.('🕒')

    let buffer = await q.download()
    if (!buffer) throw new Error('Gagal download sticker')

    await conn.sendMessage(
      m.chat,
      {
        sticker: buffer,
        mimetype: 'image/webp',
        isAiSticker: true
      },
      { quoted: m }
    )

    await m.react?.('✅')
  } catch (e) {
    await m.react?.('❌')
    m.reply(`Gagal bikin AI sticker:\n${e.message}`)
  }
}

handler.help = ['toaisticker']
handler.tags = ['sticker']
handler.command = /^(toai(sticker)?|aisticker|stickerai|sai|tstc|aer)$/i

module.exports = handler;
