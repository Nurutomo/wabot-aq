// [Stage 16 Batch B 2026-11-29] plugins/sticker/bratgif.js — Port HITOSHIMD-V4 plugins/sticker/bratgif.js (MIT).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): ctx HITOSHI (shorekeeper/Reply) -> ctx target (conn/m.reply); converter -> lib/ffmpeg-buffer.cjs; bratvid -> lib/bratvid.cjs; react via raw sock (smsg target tidak punya m.react).
'use strict'

const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const fs = require('fs')
const os = require('os')
const path = require('path')
const { ffmpeg } = require('../../lib/ffmpeg-buffer.cjs')

// ffmpeg sistem dipakai lewat lib/ffmpeg-buffer.cjs (spawn langsung).

const THEMES = { black: 'black', hitam: 'black', white: 'white', putih: 'white', green: 'green', hijau: 'green' }
const MAX_QUEUE = 4
let waiting = 0
let tail = Promise.resolve()

let handler = async (m, { conn, args, text, usedPrefix, command }) => {
    const words = [...(args || [])]
    let theme, blur
    while (words.length) {
        const w = words[0].toLowerCase()
        if (THEMES[w]) theme = THEMES[w]
        else if (/^blur[0-3]$/.test(w)) blur = Number(w.slice(4))
        else break
        words.shift()
    }
    const input = (words.join(' ') || m.quoted?.text || '').replace(/\s+/g, ' ').trim()
    if (!input) return m.reply(`Masukkan teksnya (atau reply pesan).\nContoh: ${usedPrefix}${command} yang ini anak baik\nOpsi: ${usedPrefix}${command} black blur1 halo`)
    if (input.length > 60) return m.reply('Teks terlalu panjang untuk stiker animasi. Maksimal 60 karakter.')
    if (waiting >= MAX_QUEUE) return m.reply('Antrian pembuatan brat penuh. Coba lagi sebentar lagi.')

    const raw = rawSock(conn)
    const react = (e) => raw.sendMessage(m.chat, { react: { text: e, key: m.key } }).catch(() => {})
    await react('⏳')
    waiting++
    const job = tail.then(async () => {
        const { makeBrat } = require('../../lib/bratvid.cjs')
        const out = path.join(os.tmpdir(), `brat-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`)
        try {
            await makeBrat({ text: input, theme, blur, out, format: 'mp4', hold: 1.2 })
            const mp4 = fs.readFileSync(out)
            return await ffmpeg(mp4, ['-vcodec', 'libwebp', '-vf', 'scale=512:512:flags=lanczos,fps=15', '-loop', '0', '-preset', 'default', '-an', '-vsync', '0', '-t', '8', '-q:v', '50'], 'mp4', 'webp')
        } finally {
            fs.rmSync(out, { force: true })
        }
    })
    tail = job.catch(() => {})
    try {
        const webp = await job
        await raw.sendMessage(m.chat, { sticker: webp }, { quoted: m })
        await react('✅')
    } catch (e) {
        console.error('[bratgif]', e)
        await react('❌')
        m.reply(e.code === 'MODULE_NOT_FOUND'
            ? 'Modul @napi-rs/canvas belum terpasang. Jalankan npm install lalu restart bot.'
            : 'Gagal membuat stiker animasi. Coba lagi nanti.')
    } finally {
        waiting--
    }
}

handler.command = ['bratgif', 'bratanim', 'brf', 'brtn']
handler.help = ['bratgif [white|black|green] [blur0-3] <teks>']
handler.tags = ['sticker']

module.exports = handler
