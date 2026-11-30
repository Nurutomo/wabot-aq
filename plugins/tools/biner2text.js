// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/biner2text.js
// Perubahan: shim engine core sumber (S.wrap) + react ⏳/✨/❌ dibuang; logika di-port ke
// kontrak target (m, { text, usedPrefix, command }); input dari teks atau pesan yang di-reply.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { text, usedPrefix, command }) => {
  const input = text || (m.quoted && (m.quoted.text || m.quoted.caption))

  if (!input) {
    return m.reply(
      `🚩 *BINARY TO TEXT*\n\n` +
      `Masukkan kode biner yang ingin diubah menjadi teks biasa!\n\n` +
      `*Contoh Penggunaan:*\n` +
      `\`${usedPrefix + command} 01001000 01100001 01101100 01101111\``
    )
  }

  try {
    const binary = input.trim().replace(/\s+/g, '')

    if (!/^[01]+$/.test(binary)) {
      throw new Error('Input hanya boleh berisi angka 0 dan 1.')
    }

    if (binary.length % 8 !== 0) {
      throw new Error('Format biner tidak valid (panjang bit harus kelipatan 8 bit).')
    }

    const chunks = binary.match(/.{1,8}/g)
    const result = chunks.map((bin) => String.fromCharCode(parseInt(bin, 2))).join('')

    return m.reply(`✨ *HASIL BINARY TO TEXT:*\n\n\`\`\`${result}\`\`\``)
  } catch (e) {
    console.error('[BINER2TEXT ERROR]:', e)
    return m.reply(`❌ *Error:* ${e.message || e}`)
  }
}
handler.help = ['biner2text <kode biner>', 'binarytotext <kode biner>']
handler.tags = ['tools']
handler.command = /^(biner2text|binarytotext|bine|bina|bnr)$/i

module.exports = handler
