// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/upswgc.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target; generateWAMessageContent /
// generateWAMessageFromContent diambil dari paket 'baileys' (bukan
// lib/baileys-compat.js sumber); media lewat m.download()/m.quoted.download()
// (lib/wa/normalize.js); react lewat raw socket seperti tiktok.js.
// PERBAIKAN 2026-12-02: video/gambar tidak ke-render sebagai status grup
// walau relay sukses (bot balas "Berhasil") — pesan media di dalam
// groupStatusMessageV2 tidak punya contextInfo status. Ditambahkan penanda
// yang sama seperti upswgcv2.js (isGroupStatus + statusSourceType +
// featureEligibilities + statusAttributions + statusAudienceMetadata).
// Diuji: teks jalan (2026-12-01); video 1,8 MB/15 dtk/30fps belum muncul
// sebelum perbaikan ini — perlu tes live setelah restart.
const { generateWAMessageContent, generateWAMessageFromContent } = require('baileys')
const crypto = require('crypto')
const { probeVideo } = require('../../lib/media-probe')

async function sendGroupStatus(sock, jid, content) {
  const inside = await generateWAMessageContent(content, { upload: sock.waUploadToServer.bind(sock) })
  // Penanda status grup di pesan media dalam — tanpa ini WA menerima pesan
  // (relay tidak error) tapi tidak menampilkannya sebagai status.
  const msgType = Object.keys(inside).find(k => k.endsWith('Message'))
  if (msgType) {
    const newContextInfo = {
      isGroupStatus: true,
      statusSourceType: content.video ? 1 : content.text ? 4 : 0,
      featureEligibilities: { canBeReshared: true, canReceiveMultiReact: false },
      statusAttributions: [{ type: 10 }],
      statusAudienceMetadata: { audienceType: 1 }
    }
    if (inside[msgType].contextInfo) Object.assign(inside[msgType].contextInfo, newContextInfo)
    else inside[msgType].contextInfo = newContextInfo
  }
  const messageSecret = crypto.randomBytes(32)
  const msg = generateWAMessageFromContent(jid, {
    messageContextInfo: { messageSecret },
    // 2026-12-02: pakai groupStatusMessage (v1), bukan V2 — media (foto/video)
    // tidak ke-render dengan V2 walau teks jalan; fork Baileys yang klaim
    // group status jalan memakai v1 via sendMessage. v2 tetap V2 (kontrol).
    groupStatusMessage: {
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
      if (mediaType === 'video') {
        const info = await probeVideo(buffer)
        if (info.seconds) content.seconds = info.seconds
        if (info.width) content.width = info.width
        if (info.height) content.height = info.height
      }
    } catch (e) {
      throw 'Gagal mengambil media dari balasan: ' + ((e && e.message) || e)
    }
  } else if (mType === 'imageMessage' || mType === 'videoMessage') {
    try {
      let buffer = await m.download()
      let mediaType = mType === 'imageMessage' ? 'image' : 'video'
      content[mediaType] = buffer
      content.caption = text || ''
      if (mediaType === 'video') {
        const info = await probeVideo(buffer)
        if (info.seconds) content.seconds = info.seconds
        if (info.width) content.width = info.width
        if (info.height) content.height = info.height
      }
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
