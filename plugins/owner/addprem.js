// Stage 5 Batch A (2026-11-29): alias addpremium/tambahpremium ditambahkan —
// sumber ShiraoriBOT-V3 addprem.js TIDAK dipasang sebagai file sendiri (duplikat
// fitur + store asing src/premium.json + bug jidToNum tak terdefinisi); alias
// ini memakai satu-satunya jalur addprem target (global.prems, memory-only).
let handler = async (m, { conn, text }) => {
    let who
    if (m.isGroup) who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : text
    else who = m.chat
    if (!who) throw `tag orangnya!`
    if (global.prems.includes(who.split`@`[0])) throw 'dia udah premium!'
    global.prems.push(`${who.split`@`[0]}`)
    conn.reply(m.chat, `@${who.split`@`[0]} sekarang premium!`, m, {
        contextInfo: {
            mentionedJid: [who]
        }
    })

}
handler.help = ['addprem [@user]']
handler.tags = ['owner']
handler.command = /^(add|tambah|\+)prem(ium)?$|^addp$|^dd$|^tamb$|^tm$/i

handler.rowner = true

module.exports = handler
