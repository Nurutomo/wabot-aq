// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch B 2026-11-29] copynum — RYO-YAMADA-MD plugins/tools/copynum.js; verbatim (kirim nomor sebagai teks, 3-arg gaya Baileys).
let handler = async (m, { conn }) => {
  const target = m.mentionedJid?.[0] || m.sender
  const nomor = target.split('@')[0]

  await conn.sendMessage(m.chat, { text: nomor }, { quoted: m })
}

handler.help = ['copynum']
handler.tags = ['tools']
handler.command = /^copynum$|^copy$/i

module.exports = handler