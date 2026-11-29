// Diadaptasi dari xorizn-bot src/plugins/tools/getsw.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: S.wrap (lib/engine/core sumber, tidak ada di target) dibuang; ditulis ulang ke kontrak handler wabot-aq.
// Quoted status diambil dari contextInfo pesan (m.msg.contextInfo.quotedMessage, fallback m.message).
// Dikirim ulang via relayMessage sock mentah ((conn.sock || conn), pola plugins/game/flappybird.js).
// Command dipertahankan: getsw, gsw.
let handler = async (m, { conn }) => {
  const ctx = (m.msg && m.msg.contextInfo) || (m.message && m.message[m.mtype] && m.message[m.mtype].contextInfo) || {}
  const quotedMsg = ctx.quotedMessage
  if (!quotedMsg) return m.reply('Reply status/story nya')
  try {
    let type = Object.keys(quotedMsg)[0]
    let content = quotedMsg
    if (type === 'groupStatusMessageV2') {
      content = quotedMsg[type].message
      type = Object.keys(content)[0]
    }
    if (content && content[type] && content[type].contextInfo) delete content[type].contextInfo
    const sock = (conn && conn.sock) || conn
    const relay = (sock && typeof sock.relayMessage === 'function') ? sock.relayMessage.bind(sock) : (typeof conn.relayMessage === 'function' ? conn.relayMessage.bind(conn) : null)
    if (!relay) return m.reply('Socket bot tidak mendukung relayMessage.')
    await relay(m.chat, content, {})
    m.reply('Berhasil mengambil story')
  } catch (e) {
    console.error('[getsw]', e)
    m.reply('Gagal mengambil story\n\n' + e.message)
  }
}
handler.help = ['getsw (reply status)']
handler.tags = ['tools']
handler.command = /^(getsw|gsw)$/i

module.exports = handler
