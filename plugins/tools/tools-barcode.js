// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/tools/tools-barcode.js -> plugins/tools/tools-barcode.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`Contoh:\n${usedPrefix + command} 8991234567890`)

  try {
    const url = `https://barcodeapi.org/api/128/${encodeURIComponent(text)}`

    await conn.sendFile(
      m.chat,
      url,
      'barcode.png',
      `📦 Barcode:\n${text}`,
      m
    )
  } catch (e) {
    m.reply('Gagal membuat barcode.')
  }
}

handler.help = ['barcode <teks>']
handler.tags = ['tools']
handler.command = /^barcode$|^brcd$/i
handler.limit = true

module.exports = handler;
