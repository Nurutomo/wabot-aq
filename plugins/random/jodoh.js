const fetch = require('node-fetch')
const { MessageType } = require('../../lib/wa/message-type')
const { sticker } = require('../../lib/sticker')
let handler = async (m, { conn, text, usedPrefix, command }) => {
    if (!text) throw `contoh:\n${usedPrefix + command} ariffb|dinda annisa`
    let [nama1, nama2] = text.split(/[&|.]/i)
    if (!nama1 || !nama2) throw `contoh:\n${usedPrefix + command} ariffb|dinda annisa`

    let res = await fetch(global.API('zeks', '/api/primbonjodoh', { nama1, nama2 }, 'apikey'))
    if (res.status != 200) throw await `${res.status} ${res.statusText}`
    let json = await res.json()
    if (json.status) {
        let { nama1, nama2, thumb, positif, negatif } = json.result
        stiker = await sticker(false, thumb, nama1, nama2)
        await conn.sendMessage(m.chat, stiker, MessageType.sticker, { quoted: m })
        m.reply(`
*Nama kamu:* ${nama1}
*Nama doi:* ${nama2}

*Positif:*
${positif}

*Negatif:*
${negatif}

*© stikerin*
`.trim())
    }
    else throw json

}
// [Audit bentrok 2026-12-04] 'jodoh' milik plugins/cek/cekjodoh.js (kecocokan pasangan).
// Versi primbon ini dipanggil sebagai .jodohprimbon.
handler.help = ['jodohprimbon <nama>|<nama doi>']
handler.tags = ['fun']
handler.command = /^(jodohprimbon|primjodoh)$/i

handler.limit = true

module.exports = handler