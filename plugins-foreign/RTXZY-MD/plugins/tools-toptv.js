// [Stage 13 Batch A 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchA.md).
// conn.relayMessage tidak ada di LegacyClient -> relay via sock mentah (conn.sock), pola plugins/tools/fakepolling.js.
let handler = async (m, { conn, command, usedPrefix }) => {
  // relayMessage tidak ada di LegacyClient; pakai sock mentah (pola plugins/tools/fakepolling.js).
  const relay = (conn.sock && typeof conn.sock.relayMessage === 'function') ? conn.sock.relayMessage.bind(conn.sock) : (typeof conn.relayMessage === 'function' ? conn.relayMessage.bind(conn) : null)
  if (!relay) throw 'Socket bot tidak mendukung relayMessage.'
  try {
    if (m.message.extendedTextMessage) {
      if (!m.message.extendedTextMessage.contextInfo?.quotedMessage?.videoMessage) {
        throw `Balas video dengan perintah ${usedPrefix + command}`
      }
      
      var datavid = { ptvMessage: m.message.extendedTextMessage.contextInfo.quotedMessage.videoMessage }
      await relay(m.chat, datavid, {})
    } else {
      if (!m.message.videoMessage) {
        throw `Balas video dengan perintah ${usedPrefix + command}`
      }
      
      var datavid = { ptvMessage: m.message.videoMessage }
      await relay(m.chat, datavid, {})
    }
  } catch (error) {
    m.reply(error.toString())
  }
}
handler.help = ['ptv','toptv']
handler.command = /^(toptv|ptv|ptvmessage)$|^ptvm$/i
handler.tags = ['tools']
handler.limit = true;
export default handler
