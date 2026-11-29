// [Stage 16 Batch A 2026-11-29] Adaptasi xorizn-bot src/engine/aurora/plugins/maker/kolasenama.js (ISC).
// Cek gambar via mimetype target; teks pengguna di-escape XML sebelum masuk SVG (cegah SVG rusak).
const sharp = require('sharp');
const h = require('../../lib/stage16-helpers.js')

const pluginConfig = {
    name: 'kolasenama',
    alias: ['knama', 'vcollagename', 'vcn'],
    category: 'maker',
    description: 'Buat kolase vertikal 1:2 dengan teks di tengah',
    usage: '.kolasenama <teks/[none]> (reply gambar)',
    example: '.kolasenama XORIZN-BOT',
    cooldown: 10,
    energi: 2,
    isEnabled: true
}

async function handler(m, { conn, text, args, usedPrefix, command }) {
    const sock = conn
    const react = (emoji) => h.react(conn, m, emoji)
    const prefix = usedPrefix
    // 1. Cek Media
    const isImage = h.isImage(m) || (m.quoted && m.quoted.mtype === 'imageMessage')
    if (!isImage) return m.reply(`✨ *xorizn-bot Collage*\n\n> Reply atau kirim gambar dulu ya! 🎤`)

    // 2. Cek Args (Wajib Isi)
    const input = (args || []).join(' ')
    if (!input) {
        return m.reply(
            `✨ *xorizn-bot Collage*\n\n` +
            `╭───〔 📝 *ɪɴsᴛʀᴜᴋsɪ* 〕───⬡\n` +
            `┃ Gunakan format: *${prefix}${command}* [teks]\n` +
            `┃\n` +
            `┃ 💡 *Tips:* \n` +
            `┃ • Ketik *[none]* jika ingin tanpa teks\n` +
            `┃ • Maksimal 20 karakter agar rapi\n` +
            `┃\n` +
            `┃ Contoh: *${prefix}${command} XORIZN*\n` +
            `╰────────────────────────⬡`
        );
    }
    
    // 3. Logika [none] vs Teks Biasa
    const displayText = (input === '[none]') ? '' : input
    
    if (displayText.length > 20) return m.reply('❌ *Ehh~* Teks kepanjangan! Maksimal 20 karakter ya~ 🥺')

    react('🕕')

    try {
        let buffer = m.quoted ? await m.quoted.download() : await m.download()
        if (!buffer) throw new Error('Gagal download gambar')

        const metadata = await sharp(buffer).metadata()
        const width = metadata.width
        const height = metadata.height
        const canvasHeight = height * 2
        
        let layers = [
            { input: buffer, top: 0, left: 0 },
            { input: buffer, top: height, left: 0 }
        ]

        // Tambahkan overlay teks hanya jika bukan [none]
        if (displayText !== '') {
            const fontSize = Math.round(width * 0.1)
            const svgText = `
            <svg width="${width}" height="${canvasHeight}">
                <style>
                    .title { fill: #fff; font-size: ${fontSize}px; font-family: sans-serif; font-weight: bold; text-anchor: middle; }
                    .shadow { fill: rgba(0,0,0,0.6); font-size: ${fontSize}px; font-family: sans-serif; font-weight: bold; text-anchor: middle; filter: blur(3px); }
                </style>
                <text x="${width / 2}" y="${canvasHeight / 2 + (fontSize / 3)}" class="shadow">${h.escapeXml(displayText)}</text>
                <text x="${width / 2}" y="${canvasHeight / 2 + (fontSize / 3)}" class="title">${h.escapeXml(displayText)}</text>
            </svg>`
            layers.push({ input: Buffer.from(svgText), top: 0, left: 0 })
        }

        const outBuffer = await sharp({
            create: {
                width: width,
                height: canvasHeight,
                channels: 4,
                background: { r: 0, g: 0, b: 0, alpha: 0 }
            }
        })
        .composite(layers)
        .jpeg()
        .toBuffer()

        react('✨')
        
        return sock.sendMessage(m.chat, {
            image: outBuffer,
            caption: `✨ *xorizn-bot Collage*\n\n> Kolase vertikal berhasil dibuat! 🎤`
        }, { quoted: m })

    } catch (error) {
        console.log(error.message)
        react('❌')
        m.reply(`❌ *xorizn-bot Error*\n\n> ${error.message}`)
    }
}

handler.command = ['kolasenama', 'knama', 'vcollagename', 'vcn', 'kol', 'vco']
handler.help = ['.kolasenama <teks> (reply gambar)']
handler.tags = ['maker']
module.exports = handler