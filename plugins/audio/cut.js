// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/audio/cut.js -> plugins/audio/cut.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.

const { unlinkSync, readFileSync, writeFileSync, existsSync, mkdirSync } = require('fs');
const { join } = require('path');
const os = require('os');
const { exec } = require('child_process');

let handler = async (m, { conn, sock, args, usedPrefix, command, reply }) => {
    const client = conn || sock
    try {
        let q = m.quoted ? m.quoted : m
        let mime = (q.msg || q).mimetype || q.mimetype || q.mediaType || (q.msg || q).mtype || q.mtype || ''
        if (q.mtype === 'audioMessage' || q.msg?.audioMessage || q.message?.audioMessage) {
            mime = mime || 'audio/mp4'
        }

        if (!/audio/.test(mime)) {
            return (reply || m.reply)(`Balas vn/audio yang ingin diubah dengan caption *${usedPrefix + command}*`)
        }

        if (!args[0] || !args[1]) {
            return (reply || m.reply)(`Contoh: ${usedPrefix + command} 00:00:30 00:00:30`)
        }
        // Batch E: argumen user masuk ke shell ffmpeg -> hanya izinkan HH:MM:SS.
        if (!/^\d{1,2}:\d{2}:\d{2}$/.test(args[0]) || !/^\d{1,2}:\d{2}:\d{2}$/.test(args[1])) {
            return (reply || m.reply)('Format waktu harus HH:MM:SS, contoh: .cutaudio 00:00:05 00:00:10')
        }

        let tmpDir = join(os.tmpdir(), "wabot-audio") // Batch E: tmp di os.tmpdir()
        if (!existsSync(tmpDir)) mkdirSync(tmpDir, { recursive: true })

        let getRandom = (ext) => `${Math.floor(Math.random() * 10000)}${ext}`
        let inputPath = join(tmpDir, getRandom('.mp3'))
        let outputPath = join(tmpDir, getRandom('.mp3'))

        let media = null
        if (typeof q.download === 'function') {
            media = await q.download().catch(() => null)
        }
        if (!media && typeof m.quoted?.download === 'function') {
            media = await m.quoted.download().catch(() => null)
        }
        if (!media && client?.downloadAndSaveMediaMessage) {
            media = await client.downloadAndSaveMediaMessage(q).catch(() => null)
        }
        if (!media && client?.downloadMediaMessage) {
            media = await client.downloadMediaMessage(q).catch(() => null)
        }

        if (typeof media === 'string') {
            inputPath = media
        } else if (Buffer.isBuffer(media)) {
            writeFileSync(inputPath, media)
        } else {
            return (reply || m.reply)('❌ Gagal mengunduh audio.')
        }

        exec(`ffmpeg -hide_banner -loglevel error -y -ss ${args[0]} -i "${inputPath}" -t ${args[1]} -c copy "${outputPath}"`, async (err) => {
            try {
                try { unlinkSync(inputPath) } catch {}
                if (err) return (reply || m.reply)(`_*Error!*_`)

                let buff = readFileSync(outputPath)
                await client.sendMessage(m.chat, {
                    audio: buff,
                    mimetype: 'audio/mpeg',
                    ptt: false
                }, { quoted: m })

                try { unlinkSync(outputPath) } catch {}
            } catch {
                (reply || m.reply)('Error processing file')
            }
        })

    } catch (e) {
        console.error(e)
        (reply || m.reply)('❌ Terjadi kesalahan saat memotong audio.')
    }
}

handler.help = ['cutaudio', 'potongaudio'];
handler.tags = ['audio'];
handler.command = ['cutaudio', 'cuta'];
handler.limit = true;

module.exports = handler;
