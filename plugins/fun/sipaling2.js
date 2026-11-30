// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md. */
/* JANGAN HAPUS INI 
SCRIPT BY © VYNAA VALERIE 
•• recode kasih credits 
•• contacts: (628xxxxxxxxxx)
•• instagram: @vynaa_valerie 
•• (github.com/VynaaValerie) 
*/
let handler = async (m, { conn, command, usedPrefix, text, groupMetadata }) => {
    if (!text) throw `Contoh:\n${usedPrefix + command} ganteng`

    let emojis = ['😀','😂','😎','🤔','🤩','😜','🙃','😏','🥳','🥴','😇','🫡','😡']
    let praises = [
        "Luar biasa banget! 😍",
        "Nggak ada lawannya! 🤯",
        "Beneran juara! 🏆",
        "Sungguh fenomenal! 🚀",
        "Mantap kali! 💥",
        "Top banget deh! 🥳",
    ]

    function pickRandom(list) {
        return list[Math.floor(Math.random() * list.length)]
    }

    function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[array[i], array[j]] = [array[j], array[i]]
        }
        return array
    }

    let participants = groupMetadata.participants || []
    if (!participants.length) throw 'Tidak ada peserta grup yang bisa dipilih.'
    let shuffled = shuffle([...participants])
    let target = shuffled[0].id

    let teks = `Yang *paling ${text}* adalah @${target.split('@')[0]} ${pickRandom(emojis)}\n${pickRandom(praises)}`

    conn.reply(m.chat, teks, m, { mentions: [target] })
}

handler.help = ['sipaling <teks>']
handler.command = ['sipaling', 'sip']
handler.tags = ['fun']
handler.group = true

module.exports = handler