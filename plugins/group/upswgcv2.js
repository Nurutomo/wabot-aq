// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/upswgcv2.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target; generateWAMessage diambil dari paket
// 'baileys' (bukan lib/baileys-compat.js sumber); media/audio lewat
// m.download()/m.quoted.download() (lib/wa/normalize.js); react lewat raw socket
// seperti tiktok.js.
// CATATAN: pengiriman status grup V2 (groupStatusMessageV2, ring pink) belum
// diuji live — butuh kirim status sungguhan setelah bot restart.
const { generateWAMessage } = require('baileys')
const { probeVideo } = require('../../lib/media-probe')

async function sendGroupStatusV2(sock, targetGroupId, baseContent) {
  const genMsg = await generateWAMessage(targetGroupId, baseContent, {
    userJid: sock.user.id,
    upload: sock.waUploadToServer.bind(sock)
  })
  const msgType = Object.keys(genMsg.message).find(k => k.endsWith('Message') && k !== 'senderKeyDistributionMessage')
  let mediaMessage = {}
  if (msgType) {
    mediaMessage[msgType] = genMsg.message[msgType]
    const newContextInfo = {
      isGroupStatus: true,
      statusSourceType: baseContent.text ? 4 : baseContent.audio ? 3 : baseContent.video ? 1 : 0,
      featureEligibilities: { canBeReshared: true, canReceiveMultiReact: false },
      statusAttributions: [{ type: 10 }],
      statusAudienceMetadata: { audienceType: 1 }
    }
    if (mediaMessage[msgType].contextInfo) Object.assign(mediaMessage[msgType].contextInfo, newContextInfo)
    else mediaMessage[msgType].contextInfo = newContextInfo
  }
  await sock.relayMessage(targetGroupId, { groupStatusMessageV2: { message: mediaMessage } }, { messageId: genMsg.key.id })
  return genMsg
}

function isAudioMsg(mtype, mimetype) {
  return mtype === 'audioMessage' || (typeof mimetype === 'string' && mimetype.startsWith('audio'))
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
  if (quoted && (qType === 'imageMessage' || qType === 'videoMessage' || isAudioMsg(qType, quoted.mimetype))) {
    try {
      let buffer = await quoted.download()
      if (qType === 'imageMessage') { content.image = buffer; content.caption = text || '' }
      else if (qType === 'videoMessage') {
        content.video = buffer; content.caption = text || ''
        const info = await probeVideo(buffer)
        if (info.seconds) content.seconds = info.seconds
        if (info.width) content.width = info.width
        if (info.height) content.height = info.height
      }
      else { content.audio = buffer; content.mimetype = quoted.mimetype || 'audio/mpeg'; content.ptt = (quoted.msg && quoted.msg.ptt) || false }
    } catch (e) {
      throw 'Gagal ambil media dari balasan: ' + ((e && e.message) || e)
    }
  } else if (mType === 'imageMessage' || mType === 'videoMessage' || isAudioMsg(mType, m.msg && m.msg.mimetype)) {
    try {
      let buffer = await m.download()
      if (mType === 'imageMessage') { content.image = buffer; content.caption = text || '' }
      else if (mType === 'videoMessage') {
        content.video = buffer; content.caption = text || ''
        const info = await probeVideo(buffer)
        if (info.seconds) content.seconds = info.seconds
        if (info.width) content.width = info.width
        if (info.height) content.height = info.height
      }
      else { content.audio = buffer; content.mimetype = (m.msg && m.msg.mimetype) || 'audio/mpeg'; content.ptt = (m.msg && m.msg.ptt) || false }
    } catch (e) {
      throw 'Gagal download media: ' + ((e && e.message) || e)
    }
  } else if (text && text.trim()) {
    content = { text: text.trim(), font: 0, backgroundColor: '#128C7E' }
  } else {
    return m.reply(`Cara pakainya gini:\n\n> \`${usedPrefix}upswgcv2 teks\`\n> Reply gambar/video/audio + \`${usedPrefix}upswgcv2\`\n> Kirim gambar/video + caption \`${usedPrefix}upswgcv2\``)
  }
  try {
    await react('⏳')
    await sendGroupStatusV2(sock, m.chat, content)
    await react('✅')
    return m.reply('✅ Status grup V2 (ring pink) berhasil diperbarui.')
  } catch (e) {
    await react('❌')
    throw 'Gagal posting status: ' + ((e && e.message) || e)
  }
}
handler.help = ['upswgcv2 <teks> (reply media/audio)']
handler.tags = ['group']
handler.command = /^(upswgcv2|swgcadminv2|grupstoryv2|ups|swgc|grp)$/i
handler.group = true
handler.admin = true

module.exports = handler
