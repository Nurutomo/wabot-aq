let { MessageType } = require('../../lib/wa/message-type')
let handler = async (m, { conn, text}) => {
    if (!text) throw 'Siapa yang mau di unbanned?'
    let who
    if (m.isGroup) who = m.mentionedJid[0]
    else who = m.chat
    if (!who) throw 'Tag salah satu lah'
    let users = global.db.data.users
    users[who].banned = false
    conn.reply(m.chat, `berhasil unbanned`, m)
}
handler.help = ['ban']
handler.tags = ['owner']
handler.command = /^unban(user)?$|^nb$/i
handler.rowner = true

module.exports = handler
