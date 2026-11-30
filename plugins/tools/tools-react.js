// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Ditulis ulang: sumber memakai conn.relayMessage + key fromMe:true hardcode dan
//   __dirname/args dari ctx yang tak ada. Versi ini memakai conn.sendMessage 3-arg
//   {react} dengan key dari contextInfo pesan yang di-reply (stanzaId + participant).
let handler = async (m, { conn, text, usedPrefix }) => {
  if (!m.quoted) throw 'Balas Chatnya!'
  if (!text) throw `📍 Contoh Penggunaan :\n${usedPrefix}react 🗿`
  const stanzaId = m.msg?.contextInfo?.stanzaId
  if (!stanzaId) throw 'Tidak bisa membaca pesan yang di-reply, coba reply ulang.'
  const key = {
    id: stanzaId,
    remoteJid: m.chat,
    fromMe: false,
    participant: m.quoted.sender || undefined,
  }
  await conn.sendMessage(m.chat, { react: { text: text.trim(), key } }, { quoted: m })
}
handler.help = ['react <emoji>']
handler.tags = ['tools']
handler.command = /^(react)$/i

module.exports = handler
