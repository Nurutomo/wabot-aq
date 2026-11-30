// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/plugins/sticker/sprem.js — reply stiker WEBP biasa, kirim ulang dengan
// EXIF/atribut stiker premium/avatar (isAvatar, isAiSticker, premium: 1).
// Patch lokal:
// - lib engine xorizn (S.wrap) tidak ada di target -> handler CJS biasa
//   (module.exports = handler, command + limit + owner).
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - kirim/relay/upload lewat socket mentah ((conn.sock) || conn, pola target);
//   LegacyClient tidak punya relayMessage/waUploadToServer.
// - m.quoted target (lib/wa/normalize.js) tidak punya .contextInfo/.message
//   seperti sumber: stiker diambil dari m.quoted.msg saat mtype stickerMessage.
// - m.react tidak ada di target -> m.react?.().
// - PERUBAHAN: handler.owner = true ditambahkan (batch ini Owner; sumber
//   tidak mengunci owner, hanya limit). Stiker "premium" palsu hanya owner.
const {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
  downloadContentFromMessage,
} = require('baileys')

function buildStickerExif(metadata) {
  const json = Buffer.from(JSON.stringify(metadata), 'utf-8')
  const exif = Buffer.concat([
    Buffer.from([
      0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
      0x07, 0x00,
    ]),
    Buffer.alloc(4),
    Buffer.from([0x16, 0x00, 0x00, 0x00]),
    json,
  ])
  exif.writeUInt32LE(json.length, 14)
  return exif
}

function makeChunk(type, data) {
  const typeBuffer = Buffer.from(type)
  const sizeBuffer = Buffer.alloc(4)
  sizeBuffer.writeUInt32LE(data.length, 0)
  const padding = data.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0)
  return Buffer.concat([typeBuffer, sizeBuffer, data, padding])
}

function setWebpExif(webpBuffer, metadata) {
  if (
    webpBuffer.slice(0, 4).toString() !== 'RIFF' ||
    webpBuffer.slice(8, 12).toString() !== 'WEBP'
  ) {
    throw new Error('File bukan WEBP valid.')
  }
  const chunks = []
  let offset = 12
  while (offset + 8 <= webpBuffer.length) {
    const type = webpBuffer.slice(offset, offset + 4).toString()
    const size = webpBuffer.readUInt32LE(offset + 4)
    const chunkStart = offset
    const chunkEnd = offset + 8 + size + (size % 2)
    if (chunkEnd > webpBuffer.length) break
    if (type !== 'EXIF') {
      chunks.push(webpBuffer.slice(chunkStart, chunkEnd))
    }
    offset = chunkEnd
  }
  const exifPayload = buildStickerExif(metadata)
  const exifChunk = makeChunk('EXIF', exifPayload)
  const body = Buffer.concat([...chunks, exifChunk])
  const header = Buffer.alloc(12)
  header.write('RIFF', 0)
  header.writeUInt32LE(body.length + 4, 4)
  header.write('WEBP', 8)
  return Buffer.concat([header, body])
}

async function downloadStickerBuffer(stickerMessage) {
  const stream = await downloadContentFromMessage(stickerMessage, 'sticker')
  const chunks = []
  for await (const chunk of stream) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

let handler = async (m, { conn }) => {
  const raw = (conn && conn.sock) || conn
  try {
    const jid = m.chat || m.key.remoteJid
    const quoted = m.quoted
    const stickerMessage =
      (quoted && quoted.mtype === 'stickerMessage' ? quoted.msg : null) ||
      (quoted && quoted.message && quoted.message.stickerMessage) ||
      null
    if (!stickerMessage) {
      return m.reply('Reply sticker WEBP biasa dulu.')
    }
    const mime = (quoted && (quoted.mimetype || (quoted.msg && quoted.msg.mimetype))) || stickerMessage.mimetype || ''
    if (mime && mime !== 'image/webp') {
      return m.reply('Ini bukan sticker WEBP biasa. Untuk lottie/application/was beda cara.')
    }
    const stickerBuffer = await downloadStickerBuffer(stickerMessage)
    const metadata = {
      'sticker-pack-id': '2be7e369-b5ce-4706-a3d4-f78805a20328',
      'sticker-pack-name': 'only',
      'sticker-pack-publisher': 'wabot-aq',
      'accessibility-text': 'wabot-aq',
      'android-app-store-link': 'https://whatsapp.com',
      'ios-app-store-link': 'https://whatsapp.com/ios',
      emojis: ['🦸', '😴', '😌'],
      'is-from-sticker-maker': 0,
      'is-avatar-sticker': 1,
      'avatar-sticker-template-id': 'whatsapp',
      'is-ai-sticker': 1,
      'is-avatar-country-sticker': 1,
      'is-avatar-instant-sticker': 1,
      'sticker-maker-source-type': 4,
      'is-avatar-social-sticker': 1,
      'avatar-sticker-style': 'whatsapp',
      'avatar-sticker-revision-id': '2026',
      'is-from-user-created-pack': 1,
      'origin-pack-id': 'whatsapp',
      'is-text-sticker': 1,
      premium: 1,
    }
    const finalStickerBuffer = setWebpExif(stickerBuffer, metadata)
    const upload = raw && raw.waUploadToServer ? raw.waUploadToServer.bind(raw) : undefined
    if (!upload) throw new Error('Upload media tidak tersedia.')
    const media = await prepareWAMessageMedia(
      { sticker: finalStickerBuffer },
      { upload },
    )
    const msgContent = {
      messageContextInfo: {
        limitSharingV2: {
          sharingLimited: true,
          trigger: 'CHAT_SETTING',
          limitSharingSettingTimestamp: Date.now().toString(),
          initiatedByMe: true,
        },
      },
      stickerMessage: {
        ...media.stickerMessage,
        isAnimated: stickerMessage.isAnimated || false,
        isAvatar: true,
        isAiSticker: true,
        isLottie: false,
      },
    }
    const userJid = (raw && raw.user && raw.user.id) || (conn && conn.user && conn.user.jid)
    const msg = await generateWAMessageFromContent(jid, msgContent, {
      quoted: m,
      userJid,
    })
    await raw.relayMessage(jid, msg.message, {
      messageId: msg.key.id,
    })
    console.log('Sticker berhasil diberi EXIF/atribut dan dikirim ulang')
  } catch (e) {
    console.error('❌ Error inject sticker metadata:', e)
    await m.reply('Gagal inject atribut sticker. Cek console.')
  }
}

handler.help = ['sprem']
handler.tags = ['owner']
handler.command = ['sprem', 'stickerprem', 'spremium', 'sti', 'spr']
handler.limit = true
handler.owner = true

module.exports = handler
