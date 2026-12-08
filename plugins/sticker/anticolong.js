// [Stage 15 Batch D 2026-11-29] anticolong — REWRITE dari xorizn-bot src/plugins/sticker/anticolong.js (ISC).
// Sumber memakai 'lib/engine/core' (S.wrap) + Baileys mentah xorizn yang tidak ada di target;
// logika inti (set EXIF avatar-sticker di WEBP + kirim ulang dengan limitSharingV2) ditulis
// ulang ke kontrak target:
// - Unduh stiker: 'm.quoted.download()' target (ganti downloadContentFromMessage mentah).
// - 'prepareWAMessageMedia'/'generateWAMessageFromContent' dari paket 'baileys' terinstall;
//   'upload'/'relayMessage' lewat raw socket 'conn.sock' (LegacyClient tidak punya
//   waUploadToServer; pola sama dipakai lib/stickerSound.js).
// - Fungsi murni buildStickerExif/makeChunk/setWebpExif disalin verbatim dari sumber.
// - 'handler.command' dipertahankan: anticolong/stattr/setattr/nocolong (bebas bentrok).
'use strict'

const {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
} = require('baileys')

function buildStickerExif(metadata) {
  const json = Buffer.from(JSON.stringify(metadata), "utf-8");

  const exif = Buffer.concat([
    Buffer.from([
      0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
      0x07, 0x00,
    ]),
    Buffer.alloc(4),
    Buffer.from([0x16, 0x00, 0x00, 0x00]),
    json,
  ]);

  exif.writeUInt32LE(json.length, 14);
  return exif;
}

function makeChunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const sizeBuffer = Buffer.alloc(4);
  sizeBuffer.writeUInt32LE(data.length, 0);

  const padding = data.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);

  return Buffer.concat([typeBuffer, sizeBuffer, data, padding]);
}

function setWebpExif(webpBuffer, metadata) {
  if (
    webpBuffer.slice(0, 4).toString() !== "RIFF" ||
    webpBuffer.slice(8, 12).toString() !== "WEBP"
  ) {
    throw new Error("File bukan WEBP valid.");
  }

  const chunks = [];
  let offset = 12;

  while (offset + 8 <= webpBuffer.length) {
    const type = webpBuffer.slice(offset, offset + 4).toString();
    const size = webpBuffer.readUInt32LE(offset + 4);
    const chunkStart = offset;
    const chunkEnd = offset + 8 + size + (size % 2);

    if (chunkEnd > webpBuffer.length) break;

    if (type !== "EXIF") {
      chunks.push(webpBuffer.slice(chunkStart, chunkEnd));
    }

    offset = chunkEnd;
  }

  const exifPayload = buildStickerExif(metadata);
  const exifChunk = makeChunk("EXIF", exifPayload);

  const body = Buffer.concat([...chunks, exifChunk]);

  const header = Buffer.alloc(12);
  header.write("RIFF", 0);
  header.writeUInt32LE(body.length + 4, 4);
  header.write("WEBP", 8);

  return Buffer.concat([header, body]);
}

let handler = async (m, { conn }) => {
  const raw = (conn && conn.sock) || conn
  try {
    if (!m.quoted || m.quoted.mtype !== 'stickerMessage') {
      return m.reply('Reply sticker WEBP biasa dulu.')
    }

    const stickerMessage = m.quoted.msg || {}

    if (stickerMessage.mimetype !== "image/webp") {
      return m.reply('Ini bukan sticker WEBP biasa. Untuk lottie/application/was beda cara.')
    }

    const stickerBuffer = await m.quoted.download()
    if (!stickerBuffer || !stickerBuffer.length) {
      return m.reply('Gagal mengunduh stiker. Coba lagi.')
    }

    const metadata = {
      "sticker-pack-id": "2be7e369-b5ce-4706-a3d4-f78805a20328",
      "sticker-pack-name": "only",
      "sticker-pack-publisher": 'wabot-aq',
      "accessibility-text": "wabot-aq",
      "android-app-store-link": "https://whatsapp.com",
      "ios-app-store-link": "https://whatsapp.com/ios",
      emojis: ["🦸", "😴", "😌"],
      "is-from-sticker-maker": 0,
      "is-avatar-sticker": 1,
      "avatar-sticker-template-id": "whatsapp",
      "is-ai-sticker": 1,
      "is-avatar-country-sticker": 1,
      "is-avatar-instant-sticker": 1,
      "sticker-maker-source-type": 4,
      "is-avatar-social-sticker": 1,
      "avatar-sticker-style": "whatsapp",
      "avatar-sticker-revision-id": "2026",
      "is-from-user-created-pack": 1,
      "origin-pack-id": "whatsapp",
      "is-text-sticker": 1,
    };

    const finalStickerBuffer = setWebpExif(stickerBuffer, metadata);

    const media = await prepareWAMessageMedia(
      {
        sticker: finalStickerBuffer,
      },
      {
        upload: raw.waUploadToServer,
      },
    );

    const msgContent = {
      messageContextInfo: {
        limitSharingV2: {
          sharingLimited: true,
          trigger: "CHAT_SETTING",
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
    };

    const msg = await generateWAMessageFromContent(m.chat, msgContent, {
      quoted: m,
      userJid: raw.user.id,
    });

    await raw.relayMessage(m.chat, msg.message, {
      messageId: msg.key.id,
    });

    console.log("Sticker berhasil diberi EXIF/atribut dan dikirim ulang");
  } catch (e) {
    console.error("❌ Error inject sticker metadata:", e);
    return m.reply('Gagal inject atribut sticker. Cek console.')
  }
};

handler.help = ['anticolong <reply stiker>']
handler.tags = ['sticker']
handler.command = ["anticolong", "stattr", "setattr", "nocolong", "ntc", "sttt", "noc"]
handler.limit = true

module.exports = handler
