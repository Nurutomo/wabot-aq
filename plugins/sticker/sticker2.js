// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/sticker/sticker2.js -> plugins/sticker/sticker2.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 15 Batch D 2026-11-29] sticker2 — richbot plugins/sticker/sticker2.js (ISC).
// Adaptasi dari sumber:
// - Impor '@rexxhayanasi/elaina-baileys' (fork) -> paket 'baileys' terinstall.
// - Impor '../../config.js' richbot tidak ada di target -> pack/author dari
//   'global.packname'/'global.author' target.
// - 'patchProtoInstance'/'ensurePatched' sumber DIBUANG: bot ini SUDAH mem-patch WAProto
//   (scripts/patch-baileys-sound-sticker.js, field StickerMessage.audioMessage 26);
//   patch runtime sumber akan menimpa encode proto bersama yang dipakai '.saudio'.
//   Pengiriman suara memakai 'lib/stickerSound.js' target (buildSoundStickerMessage,
//   mekanisme yang sama dengan '.saudio' yang sudah terbukti) + relayMessage raw sock.
// - 'sock.waUploadToServer'/'sock.relayMessage'/'sock.updateMediaMessage' diambil dari raw
//   socket ('conn.sock'), bukan LegacyClient (pola lib/stickerSound.js).
// - 'm.command' tidak ada di 'm' target (bridge hanya sediakan di ctx) -> pakai ctx 'command'.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - ffmpeg/ffprobe (execFile) tersedia di VPS; 'node-webpmux' terinstall (fallback RIFF ada).
const baileys = require('baileys')
const { randomBytes } = require('node:crypto')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { buildSoundStickerMessage } = require('../../lib/stickerSound.js')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const {
  downloadMediaMessage,
  downloadContentFromMessage,
  generateMessageIDV2,
} = baileys

const pluginConfig = {
  name: "sticker2",
  alias: ["s2", "stiker2", "st2", "sr2"],
  category: "sticker",
  description:
    "Membuat stiker video kotak 1:1 langsung bersuara (khusus video maks 25 detik)",
  usage: ".s2 [pack|author]",
  example: ".s2\n.sticker2\n.s2 Elysia|Arthazy",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const execFileAsync = promisify(execFile);
const MAX_DURATION = 25;

function unwrapMessageContainer(raw) {
  let cur = raw;
  for (let i = 0; i < 6 && cur; i++) {
    const next =
      cur.ephemeralMessage?.message ||
      cur.viewOnceMessageV2?.message ||
      cur.viewOnceMessageV2Extension?.message ||
      cur.viewOnceMessage?.message ||
      cur.documentWithCaptionMessage?.message ||
      cur.editedMessage?.message;
    if (!next) break;
    cur = next;
  }
  return cur || {};
}

function detectVideoNode(node) {
  if (!node) return null;

  const container = unwrapMessageContainer(
    node.message || node.fakeObj?.message || node.raw?.message || {}
  );
  const mtype =
    node.mtype ||
    node.type ||
    Object.keys(container).find((k) =>
      /videoMessage|documentMessage|imageMessage|stickerMessage|audioMessage/i.test(
        k
      )
    ) ||
    "";

  const directMsg =
    node.msg &&
    typeof node.msg === "object" &&
    (node.msg.mediaKey ||
      node.msg.url ||
      node.msg.directPath ||
      node.msg.mimetype)
      ? node.msg
      : null;

  const mediaObj =
    directMsg ||
    container[mtype] ||
    container.videoMessage ||
    container.documentMessage ||
    (node.mediaKey || node.url || node.directPath ? node : null);

  const mime = String(node.mimetype || mediaObj?.mimetype || "").toLowerCase();
  const isVideo =
    Boolean(node.isVideo) ||
    /videoMessage/i.test(mtype) ||
    /video\//i.test(mime);

  if (!isVideo) return null;

  const dlType = /documentMessage/i.test(mtype) ? "document" : "video";
  const seconds = Number(
    mediaObj?.seconds || node.seconds || node.msg?.seconds || 0
  );

  return { node, mediaObj, dlType, mime: mime || "video/mp4", seconds };
}

async function downloadVideoBuffer(videoInfo, client) {
  const { node, mediaObj, dlType } = videoInfo;

  if (mediaObj && dlType && (mediaObj.mediaKey || mediaObj.directPath || mediaObj.url)) {
    try {
      const stream = await downloadContentFromMessage(mediaObj, dlType);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buf = Buffer.concat(chunks);
      if (buf.length) return buf;
    } catch {}
  }

  if (node.fakeObj?.message || node.raw?.message || node.message) {
    try {
      const msgObj = node.fakeObj?.message
        ? node.fakeObj
        : node.raw?.message
          ? node.raw
          : node;
      const buf = await downloadMediaMessage(
        msgObj,
        "buffer",
        {},
        {
          logger: { info: () => {}, error: () => {}, warn: () => {} },
          reuploadRequest: client?.updateMediaMessage,
        }
      );
      if (buf?.length) return buf;
    } catch {}
  }

  if (typeof node.download === "function") {
    try {
      const buf = await node.download();
      if (buf?.length) return buf;
    } catch {}
  }

  return null;
}

function buildExifPayload(packname, author) {
  const json = {
    "sticker-pack-id": "com.elysia.assistant.sticker2",
    "sticker-pack-name": String(packname ?? ""),
    "sticker-pack-publisher": String(author ?? ""),
    emojis: ["🔊"],
  };
  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const jsonBuff = Buffer.from(JSON.stringify(json), "utf-8");
  const exif = Buffer.concat([exifAttr, jsonBuff]);
  exif.writeUIntLE(jsonBuff.length, 14, 4);
  return exif;
}

function injectExifRiffFallback(webpBuffer, exifData) {
  if (
    !Buffer.isBuffer(webpBuffer) ||
    webpBuffer.length < 16 ||
    webpBuffer.toString("ascii", 0, 4) !== "RIFF" ||
    webpBuffer.toString("ascii", 8, 12) !== "WEBP"
  ) {
    return webpBuffer;
  }

  const chunks = [];
  let offset = 12;
  let hasVp8x = false;
  let isAnim = false;

  while (offset + 8 <= webpBuffer.length) {
    const id = webpBuffer.toString("ascii", offset, offset + 4);
    const size = webpBuffer.readUInt32LE(offset + 4);
    const padded = size + (size % 2);
    const end = Math.min(webpBuffer.length, offset + 8 + padded);
    const rawChunk = Buffer.from(webpBuffer.subarray(offset, end));

    if (id === "VP8X") hasVp8x = true;
    if (id === "ANIM" || id === "ANMF") isAnim = true;
    if (id !== "EXIF") chunks.push({ id, rawChunk });

    offset = end;
  }

  if (!hasVp8x) {
    const vp8x = Buffer.alloc(18);
    vp8x.write("VP8X", 0, 4, "ascii");
    vp8x.writeUInt32LE(10, 4);
    vp8x[8] = 0x18;
    vp8x.writeUIntLE(511, 12, 3);
    vp8x.writeUIntLE(511, 15, 3);
    chunks.unshift({ id: "VP8X", rawChunk: vp8x });
  } else {
    const vp8xEntry = chunks.find((c) => c.id === "VP8X");
    if (vp8xEntry && vp8xEntry.rawChunk.length >= 18) {
      vp8xEntry.rawChunk[8] |= 0x08;
      if (isAnim) vp8xEntry.rawChunk[8] |= 0x02;
    }
  }

  const padByte =
    exifData.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const exifHeader = Buffer.alloc(8);
  exifHeader.write("EXIF", 0, 4, "ascii");
  exifHeader.writeUInt32LE(exifData.length, 4);
  chunks.push({
    id: "EXIF",
    rawChunk: Buffer.concat([exifHeader, exifData, padByte]),
  });

  const body = Buffer.concat(chunks.map((c) => c.rawChunk));
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(body.length + 4, 4);
  header.write("WEBP", 8, 4, "ascii");

  return Buffer.concat([header, body]);
}

async function addStickerExif(webpBuffer, packname, author) {
  const exifData = buildExifPayload(packname, author);
  try {
    const webpMod = await import("node-webpmux");
    const WebpImage = webpMod.default?.Image || webpMod.Image || webpMod.default;
    if (WebpImage) {
      const img = new WebpImage();
      await img.load(webpBuffer);
      img.exif = exifData;
      return await img.save(null);
    }
  } catch {}
  return injectExifRiffFallback(webpBuffer, exifData);
}

async function probeVideoMeta(inPath, fallbackSeconds = 0) {
  let duration = fallbackSeconds || 0;
  let hasAudio = true;

  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error",
      "-show_entries", "format=duration:stream=codec_type",
      "-of", "json",
      inPath,
    ]);
    const parsed = JSON.parse(stdout || "{}");
    const durVal = parseFloat(parsed?.format?.duration);
    if (Number.isFinite(durVal) && durVal > 0) {
      duration = durVal;
    }
    if (Array.isArray(parsed?.streams)) {
      hasAudio = parsed.streams.some((s) => s.codec_type === "audio");
    }
  } catch {}

  return { duration, hasAudio };
}

function parseFfmpegDuration(stderrText) {
  const matches = [
    ...String(stderrText || "").matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g),
  ];
  if (!matches.length) return 0;
  const last = matches[matches.length - 1];
  const sec = Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]);
  return Number.isFinite(sec) ? sec : 0;
}

function generateWaveform(seedBuf, length = 64) {
  const wf = Buffer.alloc(length);
  for (let i = 0; i < length; i++) {
    const b =
      seedBuf && seedBuf.length ? seedBuf[(i * 19 + 7) % seedBuf.length] : i * 11;
    wf[i] = 18 + (b % 76);
  }
  return wf;
}

async function convertVideoToSquareWebp(inPath, outPath) {
  const encodeAttempt = async (fps, qv) => {
    await execFileAsync("ffmpeg", [
      "-y",
      "-i", inPath,
      "-t", String(MAX_DURATION),
      "-vf", `fps=${fps},scale=512:512:force_original_aspect_ratio=increase,crop=512:512,setsar=1`,
      "-c:v", "libwebp",
      "-lossless", "0",
      "-compression_level", "6",
      "-q:v", String(qv),
      "-loop", "0",
      "-preset", "picture",
      "-an",
      "-vsync", "0",
      outPath,
    ]);
    return await fs.readFile(outPath);
  };

  const profiles = [
    [12, 55],
    [10, 44],
    [8, 34],
    [6, 24],
    [5, 16],
  ];

  let webp = null;
  for (const [fps, qv] of profiles) {
    webp = await encodeAttempt(fps, qv);
    if (webp.length <= 880 * 1024) break;
  }
  return webp;
}

async function extractOggOpusFromVideo(inPath, outPath) {
  const { stderr } = await execFileAsync("ffmpeg", [
    "-y",
    "-i", inPath,
    "-vn",
    "-map", "0:a:0",
    "-t", String(MAX_DURATION),
    "-af", "aresample=48000:async=1:first_pts=0",
    "-c:a", "libopus",
    "-b:a", "48k",
    "-vbr", "on",
    "-compression_level", "10",
    "-ac", "1",
    "-ar", "48000",
    "-application", "audio",
    "-avoid_negative_ts", "make_zero",
    "-f", "ogg",
    outPath,
  ]);

  const oggBuffer = await fs.readFile(outPath);
  if (!oggBuffer || oggBuffer.length < 200) {
    throw new Error("Video tidak memiliki suara yang valid.");
  }

  const realSeconds = parseFfmpegDuration(stderr);
  return { oggBuffer, realSeconds };
}

function parsePackAuthor(text) {
  const defaultPack = global.packname || "wabot-aq";
  const defaultAuthor = global.author || "Nurutomo";

  const raw = String(text || "").trim();
  if (!raw) return { packname: defaultPack, author: defaultAuthor };

  if (raw.includes("|")) {
    const [p, a] = raw.split("|");
    return {
      packname: (p || "").trim() || defaultPack,
      author: (a || "").trim() || defaultAuthor,
    };
  }

  return { packname: raw, author: defaultAuthor };
}

async function handler(m, { sock, conn, command }) {
  const raw = (conn && conn.sock) || (sock && sock.sock) || sock || conn
  const react = async (emoji) => {
    try {
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const videoInfo = detectVideoNode(m.quoted) || detectVideoNode(m);

  if (!videoInfo) {
    return m.reply(
      `🎬 *sᴛɪᴄᴋᴇʀ ᴠɪᴅᴇᴏ ᴀᴜᴅɪᴏ*\n\n` +
        `Fitur \`${m.prefix}${command}\` khusus untuk *video* ya! Otomatis crop kotak 1:1 dan langsung menyertakan audio dari videonya.\n\n` +
        `*ᴄᴀʀᴀ ᴘᴀᴋᴀɪ:*\n` +
        `> Kirim atau reply *video* (maks ${MAX_DURATION} detik) dengan \`${m.prefix}s2\` atau \`${m.prefix}sticker2\`\n` +
        `> Custom watermark: \`${m.prefix}s2 PackName|Author\`\n\n` +
        `_Kalau mau stiker gambar atau tanpa suara, pakai \`${m.prefix}s\` aja._`
    );
  }

  if (videoInfo.seconds && videoInfo.seconds > MAX_DURATION + 0.5) {
    return m.reply(
      `❌ *ᴠɪᴅᴇᴏ ᴛᴇʀʟᴀʟᴜ ᴘᴀɴᴊᴀɴɢ*\n\n` +
        `> Durasi video: *${Math.round(videoInfo.seconds)} detik*\n` +
        `> Maksimal: *${MAX_DURATION} detik* (video & audio)`
    );
  }

  await react("🕕");

  const tmpId = randomBytes(6).toString("hex");
  const inPath = path.join(os.tmpdir(), `s2_in_${tmpId}.mp4`);
  const webpPath = path.join(os.tmpdir(), `s2_out_${tmpId}.webp`);
  const oggPath = path.join(os.tmpdir(), `s2_aud_${tmpId}.ogg`);

  try {
    const buffer = await downloadVideoBuffer(videoInfo, raw);
    if (!buffer || !buffer.length) {
      await react("❌");
      return m.reply("❌ Gagal mengunduh video. Coba kirim atau reply ulang videonya.");
    }

    await fs.writeFile(inPath, buffer);

    const { duration, hasAudio } = await probeVideoMeta(inPath, videoInfo.seconds);

    if (duration > MAX_DURATION + 0.5) {
      await react("❌");
      return m.reply(
        `❌ *ᴠɪᴅᴇᴏ ᴛᴇʀʟᴀʟᴜ ᴘᴀɴᴊᴀɴɢ*\n\n` +
          `> Durasi video: *${duration.toFixed(1)} detik*\n` +
          `> Maksimal: *${MAX_DURATION} detik* (video & audio)`
      );
    }

    if (!hasAudio) {
      await react("❌");
      return m.reply(
        `❌ Video ini tidak memiliki suara/audio!\n> Kalau mau bikin stiker video tanpa suara, gunakan \`${m.prefix}s\`.`
      );
    }

    const { packname, author } = parsePackAuthor(m.text);

    const [rawWebp, audioResult] = await Promise.all([
      convertVideoToSquareWebp(inPath, webpPath),
      extractOggOpusFromVideo(inPath, oggPath),
    ]);

    const stickerBuffer = await addStickerExif(rawWebp, packname, author);

    const chosenSec =
      audioResult.realSeconds > 0
        ? audioResult.realSeconds
        : duration > 0
          ? duration
          : 5;
    const seconds = Math.max(1, Math.min(MAX_DURATION, Math.round(chosenSec)));

    // Kirim via engine stiker bersuara target (lib/stickerSound.js, sama dengan .saudio):
    // WAProto sudah dipatch (field audioMessage 26), tanpa patch proto runtime.
    const { stickerMessage } = await buildSoundStickerMessage({
      stickerBuffer,
      audioBuffer: audioResult.oggBuffer,
      sock: raw,
      options: { seconds },
    });

    if (stickerMessage.audioMessage && !stickerMessage.audioMessage.waveform?.length) {
      stickerMessage.audioMessage.waveform = generateWaveform(audioResult.oggBuffer);
    }

    if (m.key?.id && m.message) {
      stickerMessage.contextInfo = {
        stanzaId: m.key.id,
        participant: m.key.participant || m.sender,
        quotedMessage: m.message,
      };
    }

    const msgId = typeof generateMessageIDV2 === 'function'
      ? generateMessageIDV2(raw.user?.id)
      : undefined;
    await raw.relayMessage(m.chat, { stickerMessage }, { messageId: msgId });
    await react("✅");
  } catch (err) {
    console.error("[sticker2]", err);
    await react("❌");
    const msg = String(err?.message || "");
    if (/stream specifier|does not contain any stream|tidak memiliki suara/i.test(msg)) {
      return m.reply(
        `❌ Video ini tidak memiliki jalur audio.\n> Gunakan \`${m.prefix}s\` untuk stiker video tanpa suara.`
      );
    }
    return m.reply(
      `❌ Gagal membuat stiker video bersuara.\n> _${msg || "Terjadi kesalahan saat memproses video."}_`
    );
  } finally {
    await fs.unlink(inPath).catch(() => {});
    await fs.unlink(webpPath).catch(() => {});
    await fs.unlink(oggPath).catch(() => {});
  }
}
module.exports = wrapRichbot(pluginConfig, handler)