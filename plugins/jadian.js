let R = Math.random
let Fl = Math.floor
let toM = a => '@' + a.split('@')[0]
function handler(m, { groupMetadata }) {
    let ps = (groupMetadata && Array.isArray(groupMetadata.participants)) ? groupMetadata.participants.map(v => v.jid) : []
    if (!ps.length) return m.reply('Perintah ini hanya bisa dipakai di dalam grup.')
    let a = ps[Fl(R() * ps.length)]
    let b
    do b = ps[Fl(R() * ps.length)]
    while (b === a)
    m.reply(`${toM(a)} ❤️ ${toM(b)}`, null, {
        contextInfo: {
            mentionedJid: [a, b]
        }
    })
}
handler.help = ['jadian']
handler.tags = ['main']
handler.command = ['jadian']
handler.group = true
handler.limit = true

module.exports = handler