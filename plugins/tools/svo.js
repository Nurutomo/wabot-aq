// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/tools/svo.js -> plugins/tools/svo.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Dipasang apa adanya; client = conn||sock, sendMessage 3-arg {viewOnce} lolos LegacyClient.

let handler = async (m, { sock, conn, usedPrefix, command }) => {
  const client = conn || sock
  const quoted = m.quoted || m
  const mime = quoted.mimetype || m.mimetype || ''

  if (!mime || (!/image/i.test(mime) && !/video/i.test(mime) && !/audio/i.test(mime))) {
    return m.reply(`Kirim atau balas (reply) media dengan command:\n${usedPrefix}${command}`)
  }

  let buffer
  try {
    buffer = typeof quoted.download === 'function' ? await quoted.download() : await m.download()
  } catch (e) {
    return m.reply(`Gagal mengunduh media: ${e.message || e}`)
  }

  if (!buffer || !Buffer.isBuffer(buffer)) {
    return m.reply('Buffer media tidak valid.')
  }

  const caption = quoted.caption || quoted.text || m.text || ''

  try {
    if (/video/i.test(mime)) {
      return await client.sendMessage(
        m.chat,
        {
          video: buffer,
          caption: caption || undefined,
          mimetype: mime,
          viewOnce: true
        },
        { quoted: m.raw }
      )
    }

    if (/audio/i.test(mime)) {
      return await client.sendMessage(
        m.chat,
        {
          audio: buffer,
          mimetype: mime,
          viewOnce: true
        },
        { quoted: m.raw }
      )
    }

    return await client.sendMessage(
      m.chat,
      {
        image: buffer,
        caption: caption || undefined,
        mimetype: mime || 'image/jpeg',
        viewOnce: true
      },
      { quoted: m.raw }
    )
  } catch (e) {
    return m.reply(`Gagal mengirim media View Once: ${e.message || e}`)
  }
}

handler.command = ['svo', 'sendviewonce', 'sendvo', 'send']
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

module.exports = handler;
