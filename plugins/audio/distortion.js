// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/audio/distortion.js -> plugins/audio/distortion.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.

const { unlinkSync, readFileSync, writeFileSync, existsSync, mkdirSync } = require('fs');
const { join } = require('path');
const os = require('os');
const { exec } = require('child_process');

const handler = async (m, { conn, sock, usedPrefix, command, reply }) => {
  const client = conn || sock
  try {
    let q = m.quoted ? m.quoted : m
    let mime = (q.msg || q).mimetype || q.mimetype || q.mediaType || (q.msg || q).mtype || q.mtype || ""
    if (q.mtype === "audioMessage" || q.msg?.audioMessage || q.message?.audioMessage) {
      mime = mime || "audio/mp4"
    }

    if (!/audio/.test(mime)) {
      return (reply || m.reply)(`*[INFO] Reply audio atau VN dengan perintah ${usedPrefix + command}*`)
    }

    let tmpDir = join(os.tmpdir(), "wabot-audio") // Batch E: tmp di os.tmpdir()
    if (!existsSync(tmpDir)) mkdirSync(tmpDir, { recursive: true })

    let getRandom = (ext) => `${Math.floor(Math.random() * 100000)}_${Date.now()}${ext}`
    let inputPath = join(tmpDir, getRandom(".mp3"))
    let outputPath = join(tmpDir, getRandom(".mp3"))

    let media = null
    if (typeof q.download === "function") {
      media = await q.download().catch(() => null)
    }
    if (!media && typeof m.quoted?.download === "function") {
      media = await m.quoted.download().catch(() => null)
    }

    if (typeof media === "string") {
      inputPath = media
    } else if (Buffer.isBuffer(media)) {
      writeFileSync(inputPath, media)
    } else {
      return (reply || m.reply)("❌ Gagal mengunduh audio. Balas (reply) pesan audio atau VN!")
    }

    const ffmpegFilter = "-af \"acompressor=threshold=0.1:ratio=20:attack=1:release=10,acrusher=level_in=8:level_out=18:bits=8:mode=log:aa=1\""
    exec(`ffmpeg -hide_banner -loglevel error -y -i "${inputPath}" ${ffmpegFilter} "${outputPath}"`, async (err) => {
      try {
        try { unlinkSync(inputPath) } catch {}
        if (err) return (reply || m.reply)("❌ Gagal memproses efek audio!")

        let buff = readFileSync(outputPath)
        await client.sendMessage(m.chat, {
          audio: buff,
          mimetype: "audio/mpeg",
          ptt: false
        }, { quoted: m })

        try { unlinkSync(outputPath) } catch {}
      } catch {
        (reply || m.reply)("Error processing audio file")
      }
    })
  } catch (e) {
    console.error(e)
    (reply || m.reply)("❌ Terjadi kesalahan pada fitur audio effect.")
  }
}

handler.help = ["distortion"]
handler.tags = ["audio"]
handler.command = ["distortion", "dst"]
handler.limit = true

module.exports = handler;
