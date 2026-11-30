// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/upswgc.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target; generateWAMessageContent /
// generateWAMessageFromContent diambil dari paket 'baileys' (bukan
// lib/baileys-compat.js sumber); media lewat m.download()/m.quoted.download()
// (lib/wa/normalize.js); react lewat raw socket seperti tiktok.js.
// CATATAN: pengiriman status grup (groupStatusMessageV2) belum diuji live —
// butuh kirim status sungguhan setelah bot restart.
const { generateWAMessageContent, generateWAMessageFromContent } = require('baileys')
const crypto = require('crypto')

async function sendGroupStatus(sock, jid, content) {
  const inside = await generateWAMessageContent(content, { upload: sock.waUploadToServer.bind(sock) })
  const messageSecret = crypto.randomBytes(32)
  const msg = generateWAMessageFromContent(jid, {
    messageContextInfo: { messageSecret },
    groupStatusMessageV2: {
      message: { ...inside, messageContextInfo: { messageSecret } }
    }
  }, {})
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id })
  return msg
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.relayMessage !== 'function') throw 'Socket WhatsApp belum siap.'
  const react = async (emoji) => {
    try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  let content = {}
  let quoted = m.quoted
  let qType = quoted && quoted.mtype
  let mType = m.mtype
  if (quoted && (qType === 'imageMessage' || qType === 'videoMessage')) {
    try {
      let buffer = await quoted.download()
      let mediaType = qType === 'imageMessage' ? 'image' : 'video'
      content[mediaType] = buffer
      content.caption = text || ''
    } catch (e) {
      throw 'Gagal mengambil media dari balasan: ' + ((e && e.message) || e)
    }
  } else if (mType === 'imageMessage' || mType === 'videoMessage') {
    try {
      let buffer = await m.download()
      let mediaType = mType === 'imageMessage' ? 'image' : 'video'
      content[mediaType] = buffer
      content.caption = text || ''
    } catch (e) {
      throw 'Gagal mendownload media: ' + ((e && e.message) || e)
    }
  } else if (text && text.trim()) {
    content = { text: text.trim(), font: 0, backgroundColor: '#128C7E' }
  } else {
    return m.reply(`⚠️ *CARA PAKAI*\n\n> \`${usedPrefix}upswgc teks\`\n> Reply gambar/video + \`${usedPrefix}upswgc\`\n> Kirim gambar/video + caption \`${usedPrefix}upswgc\``)
  }
  try {
    await react('⏳')
    await sendGroupStatus(sock, m.chat, content)
    await react('✅')
    return m.reply('✅ *Berhasil!* Status grup telah diperbarui oleh admin.')
  } catch (e) {
    await react('❌')
    throw 'Gagal memposting status: ' + ((e && e.message) || e)
  }
}
handler.help = ['upswgc <teks> (reply media)']
handler.tags = ['group']
handler.command = /^(upswgc|swgcadmin|grupstory|swg|gru)$/i
handler.group = true
handler.admin = true

module.exports = handler
