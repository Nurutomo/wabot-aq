// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/tools/rch-2.js -> plugins/tools/rch-2.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Fase 6 HOLD-key re-run 2026-11-29] rch-2: adaptasi dari rch.js ASLI (bukan stub 2-baris); command hanya 'reactchannel'.
// @description React pesan WhatsApp Channel
// @category Tools
// @url https://apiii-xrina.vercel.app/


let handler = async (m, {
    conn,
    text,
    usedPrefix,
    command
}) => {
    if (!text) {
        return m.reply(`Contoh:\n${usedPrefix + command} https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R/153 👍`)
    }

    let args = text.trim().split(/\s+/)
    let url = args[0]
    let reaction = args[1] || '👍'

    if (!url.includes('whatsapp.com/channel/')) {
        return m.reply('❌ URL harus berupa link pesan WhatsApp Channel.')
    }

    try {
        let api = `https://apiii-xrina.vercel.app/tools/rch?url=${encodeURIComponent(url)}&reaction=${encodeURIComponent(reaction)}&apikey=Rin-rch`

        let res = await fetch(api)
        let json = await res.json()

        if (!json.status) {
            throw new Error(json.message || 'Gagal mengirim reaction.')
        }

        let data = json.data || {}

        await m.reply(
            `✅ *Reaction berhasil dikirim!*\n\n` +
            `💬 Reaction : ${data.reaction?.join(' ') || reaction}\n` +
            `📢 Channel : WhatsApp Channel\n` +
            `📝 Status : ${data.message || 'Berhasil mengirim react ke pesan channel'}`
        )
    } catch (e) {
        console.error('[RCH]', e)
        return m.reply(`❌ Gagal mengirim reaction:\n${e.message || e}`)
    }
}

handler.help = ['reactchannel <url> <reaction>']
handler.tags = ['tools']
handler.command = ['reactchannel', 'rel'] // trim 'rch' (bukan bagian entri ini)

module.exports = handler;
