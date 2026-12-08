// [Migrasi RYO 2026-11-30] GABUNG: plugins-foreign/RYO-YAMADA-MD/plugins/tools/toptv.js
// (.tovideonote/.topvn/.tovi, video -> video note) digabung ke sini — fungsi SAMA,
// implementasi lokal lebih ringan (relayMessage, tanpa download ulang); perintah dipertahankan.
// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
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
handler.help = ['ptv','toptv','tovideonote','topvn']
handler.command = /^(toptv|ptv|ptvmessage|tovideonote|topvn|tovi)$|^ptvm$/i
handler.tags = ['tools']
handler.limit = true;
module.exports = handler
