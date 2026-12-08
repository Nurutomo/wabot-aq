// Adapted for wabot-aq — Stage 15 Batch C (2026-11-29). Source: games-wabot (GPL-3.0-or-later).
// Migrated to plugins/main/ as CommonJS — Wave 1 (2026-11-30). Behaviour unchanged.
let handler = async (m, { conn, text }) => {
    conn.req = conn.req ? conn.req : {}
    if (!text) return conn.reply(m.chat, 'Mau request apa an?', m)
    let name = conn.getName(m.sender)
    let _text = ('*dari:* ' + name + '\n*No:* ' + m.sender.split`@`[0] + '\nRequest:')
    conn.reply(m.chat, 'Pesan Anda sudah terkirim', m)
    conn.req[m.sender] = {
        name,
        text,
        date: new Date * 1
    }
    for (let jid of (global.owner || []).map(v => String(v).replace(/[^0-9]/g, '') + '@s.whatsapp.net').filter(v => v != conn.user.jid)) {
       m.reply(_text, jid)
       m.reply(text, jid)
    }
}
handler.help = ['request [teks]']
handler.tags = ['main']
handler.command = /^(request|req|requ)$/i
handler.fail = null
module.exports = handler
