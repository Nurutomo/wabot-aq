// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/swgcv2all.js -> plugins/owner/swgcv2all.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber:
// src/engine/nimbus/plugins/owner/swgcv2all.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); isOwner: true pada config
// dipetakan adapter menjadi wrapped.owner = true, ditegakkan dispatcher
// lewat lib/permission.js (checkAccess).
// Patch lokal:
// - hapus impor tak terpakai: getAssetBuffer (xorizn-asset-manager),
//   config (botConfig tak terpakai), saluranCtx (xorizn-context);
// - `import { generateWAMessage } from '../../src/lib/baileys.js'`
//   (wrapper xorizn atas '@whiskeysockets/baileys', tidak ada di target)
//   -> `from 'baileys'` (generateWAMessage terverifikasi diekspor Baileys
//   7.0.0-rc14, node_modules/baileys/lib/Utils/messages.js);
// - `import { fileTypeFromBuffer } from 'file-type'` -> file-type target
//   v16.5.4 tidak mengekspor nama itu; pakai default import +
//   FileType.fromBuffer;
// - sock.groupFetchAllParticipating / sock.relayMessage /
//   sock.waUploadToServer / sock.user.id tidak ada di LegacyClient
//   (lib/wa/legacy.js) -> pakai socket Baileys mentah
//   (sock.sock || sock), pola Stage 9;
// - m.react -> m.react?.(...) (tidak ada di smsg target);
// - m.quoted.isMedia / m.isVideo / m.ptt tidak ada di m target ->
//   deteksi media lewat m.mtype / m.quoted.mimetype / m.quoted.msg.ptt;
// - te() memakai `command` dari ctx (m.command tidak ada di m target).
// CATATAN: konstruksi pesan groupStatusMessageV2 sintetis + relayMessage
// belum terverifikasi live (butuh grup nyata); smoke test hanya membuktikan
// jalur bantuan, tanpa-grup, dan pemanggilan dengan socket mock.
const FileType = require('file-type');
const te = require('../../lib/xorizn/xorizn-error.js');
const { generateWAMessage } = require('baileys');

function buildSyntheticSwGcRawMessage(sock, remoteJid, innerMessage, messageId) {
  const botJid = sock.user?.id?.split(':')[0] + '@s.whatsapp.net'
  return {
    key: {
      remoteJid,
      fromMe: true,
      id: messageId,
      participant: botJid,
    },
    message: {
      groupStatusMessageV2: {
        message: innerMessage,
      },
    },
    messageTimestamp: Math.floor(Date.now() / 1000),
  }
}

const pluginConfig = {
  name: 'swgcv2all',
  alias: ['statusgrupv2all', 'swgl'],
  category: 'owner',
  description: 'Post Group Status V2 ke SEMUA grup',
  usage: '.swgcv2all <teks> atau reply media',
  example: '.swgcv2all Halo semua grup!',
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 0,
  isEnabled: true,
}

async function handler(m, { sock, command }) {
  const raw = (sock && sock.sock) || sock
  const text = m.text || ''

  let rawContent = null

  const quotedMime = (m.quoted && m.quoted.mimetype) || ''
  const quotedIsMedia = !!quotedMime
  if (m.isMedia || quotedIsMedia) {
    let buffer
    if (quotedIsMedia) {
      buffer = await m.quoted.download()
    } else if (m.isMedia) {
      buffer = await m.download()
    }

    if (!buffer) {
      return m.reply('❌ Gagal mengunduh media. Silakan coba lagi.')
    }

    const fileType = await FileType.fromBuffer(buffer)
    const mime = fileType ? fileType.mime : 'application/octet-stream'

    if (mime.startsWith('image/')) {
      rawContent = { image: buffer, caption: text }
    } else if (mime.startsWith('video/')) {
      rawContent = { video: buffer, caption: text }
    } else if (mime.startsWith('audio/')) {
      rawContent = {
        audio: buffer,
        mimetype: 'audio/mpeg',
        ptt: (m.quoted && m.quoted.msg && m.quoted.msg.ptt) || (m.msg && m.msg.ptt) || false,
      }
    } else {
      return m.reply('❌ Format media tidak didukung untuk SW GC.')
    }
  } else if (text) {
    rawContent = { text: text }
  } else {
    return m.reply(
      `👋 *sᴡɢᴄᴠ2 ᴀʟʟ ɢʟᴏʙᴀʟ*\n\n` +
      `> Kirim pesan *Status Grup V2* ke SEMUA grup sekaligus.\n\n` +
      `╭┈┈⬡「 📋 *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ* 」\n` +
      `┃ ${m.prefix}swgcv2all Halo semua!\n` +
      `┃ atau reply gambar/video dengan caption ${m.prefix}swgcv2all\n` +
      `╰┈┈┈┈⬡`
    )
  }

  await m.react?.('🕕')

  try {
    const groups = await raw.groupFetchAllParticipating()
    const groupIds = Object.keys(groups)

    if (groupIds.length === 0) {
      await m.react?.('❌')
      return m.reply('❌ Bot tidak berada di grup manapun.')
    }

    await m.reply(`⏳ *Memulai Broadcast Status Grup V2 ke ${groupIds.length} Grup...*\n\n> Proses ini mungkin memakan waktu beberapa saat.`)

    let successCount = 0
    let failCount = 0

    for (const targetGroupId of groupIds) {
      try {
        let baseContent = {}
        if (rawContent.image) {
          baseContent = { image: rawContent.image, caption: rawContent.caption || '' }
        } else if (rawContent.video) {
          baseContent = { video: rawContent.video, caption: rawContent.caption || '' }
        } else if (rawContent.audio) {
          baseContent = { audio: rawContent.audio, mimetype: rawContent.mimetype || 'audio/mpeg', ptt: rawContent.ptt || false }
        } else if (rawContent.text) {
          baseContent = { text: rawContent.text }
        }

        const genMsg = await generateWAMessage(targetGroupId, baseContent, {
          userJid: raw.user.id,
          upload: raw.waUploadToServer
        })

        const msgType = Object.keys(genMsg.message).find(k => k.endsWith('Message') && k !== 'senderKeyDistributionMessage')

        let mediaMessage = {}
        if (msgType) {
          mediaMessage[msgType] = genMsg.message[msgType]
          const newContextInfo = {
            isGroupStatus: true,
            statusSourceType: rawContent.text ? 4 : rawContent.audio ? 3 : rawContent.video ? 1 : 0,
            featureEligibilities: {
              canBeReshared: true,
              canBeSentToParticipants: true
            },
            statusAttributions: [
              {
                type: 10
              }
            ],
            statusAudienceMetadata: {
              audienceType: 1
            }
          }

          if (mediaMessage[msgType].contextInfo) {
            Object.assign(mediaMessage[msgType].contextInfo, newContextInfo)
          } else {
            mediaMessage[msgType].contextInfo = newContextInfo
          }
        }

        const messageId = genMsg.key.id
        const finalMessage = buildSyntheticSwGcRawMessage(
          raw,
          targetGroupId,
          mediaMessage,
          messageId
        )

        await raw.relayMessage(targetGroupId, finalMessage.message, {
          messageId: messageId,
        })

        successCount++
      } catch (err) {
        failCount++
      }
    }

    await m.react?.('✅')
    await m.reply(
      `✅ *sᴡɢᴄᴠ2 ᴀʟʟ sᴇʟᴇsᴀɪ*\n\n` +
      `╭┈┈⬡「 📊 *ʀᴇsᴜʟᴛ* 」\n` +
      `┃ 🌐 Total Grup: *${groupIds.length}*\n` +
      `┃ ✅ Sukses: *${successCount}*\n` +
      `┃ ❌ Gagal: *${failCount}*\n` +
      `╰┈┈┈┈⬡\n\n` +
      `> Broadcast Status Grup V2 (Ring Pink) berhasil dikirim ke semua grup!`
    )

  } catch (error) {
    console.error('[SwgcV2All] Error:', error.message)
    await m.react?.('☢')
    await m.reply(te(m.prefix, command, m.pushName))
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
