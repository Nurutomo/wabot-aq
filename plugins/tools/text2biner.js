// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/text2biner.js
// Perubahan: shim engine core sumber (S.wrap) + react ⏳/✨/❌ dibuang; logika di-port ke
// kontrak target (m, { text, usedPrefix, command }); input dari teks atau pesan yang di-reply.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { text, usedPrefix, command }) => {
  const input = text || (m.quoted && (m.quoted.text || m.quoted.caption))

  if (!input) {
    return m.reply(
      `🚩 *TEXT TO BINARY*\n\n` +
      `Masukkan teks yang ingin diubah menjadi kode biner!\n\n` +
      `*Contoh Penggunaan:*\n` +
      `\`${usedPrefix + command} Halo dunia\``
    )
  }

  try {
    const binary = input.split('').map((char) => {
      return char.charCodeAt(0).toString(2).padStart(8, '0')
    }).join(' ')

    return m.reply(`✨ *HASIL TEXT TO BINARY:*\n\n\`\`\`${binary}\`\`\``)
  } catch (e) {
    console.error('[TEXT2BINER ERROR]:', e)
    return m.reply(`❌ *Error:* ${e.message || e}`)
  }
}
handler.help = ['text2biner <teks>', 'texttobinary <teks>']
handler.tags = ['tools']
handler.command = /^(text2biner|texttobinary|tex|text|texr)$/i

module.exports = handler
