// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch B 2026-11-29] encode/decode — RYO-YAMADA-MD plugins/tools/encode.js; DITULIS ULANG native (Buffer base64): sumber memakai scrape base64encode.org/base64decode.org yang tidak perlu — hasil identik, tanpa dependensi eksternal.
let handler = async (m, { text, args, command }) => {
    if (command === 'encode') {
        if (!args[0]) return m.reply('Mana text yang mau diubah ke base64?')
        const input = args.join(' ')
        const result = Buffer.from(input, 'utf8').toString('base64')
        return m.reply(`*Base64 Encode*\n\n▢ *Original:* ${input}\n\n▢ *Hasil:* ${result}`)
    } else if (command === 'decode') {
        if (!args[0]) return m.reply('Mana text base64 yang mau didecode?')
        const input = args.join(' ').trim()
        if (!/^[A-Za-z0-9+/=\r\n ]+$/.test(input)) return m.reply('Kayaknya text yang kamu kasih bukan base64 deh, atau ada error. Coba cek lagi ya!')
        try {
            const result = Buffer.from(input.replace(/\s+/g, ''), 'base64').toString('utf8')
            if (!result) throw new Error('kosong')
            return m.reply(`*Base64 Decode*\n\n▢ *Base64:* ${input}\n\n▢ *Hasil:* ${result}`)
        } catch (e) {
            return m.reply('Kayaknya text yang kamu kasih bukan base64 deh, atau ada error. Coba cek lagi ya!')
        }
    }
}

handler.help = ['encode', 'decode']
handler.tags = ['tools']
handler.command = ['encode', 'decode']
handler.limit = false

module.exports = handler