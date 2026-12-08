let handler = async (m, { conn, args: [event], text }) => {
    // [Audit 2026-12-05] event kosong membuat event.toLowerCase() melempar TypeError.
    if (!event) throw 'Contoh: .simulate welcome @user (event: welcome, bye, delete, promote, demote)'
    let mentions = text.replace(event, '').trimStart()
    let who = mentions && typeof conn.parseMention === 'function' ? conn.parseMention(mentions) : []
    let participants = who.length ? who : [m.sender]
    let action = false
    m.reply(`Simulating ${event}...`)
    switch (event.toLowerCase()) {
        case 'add':
        case 'invite':
        case 'welcome':
            action = 'add'
            break
        case 'bye':
        case 'kick':
        case 'leave':
        case 'remove':
            action = 'remove'
            break
        case 'promote':
            action = 'promote'
            break
        case 'demote':
            action = 'demote'
            break
        case 'delete':
            deleted = m
            break
        default: throw `List Event: welcome, bye, delete, promote, demote`
    }
    if (action) {
        if (typeof conn.onParticipantsUpdate !== 'function') return m.reply('Simulasi event peserta belum didukung klien ini.')
        return conn.onParticipantsUpdate({
            jid: m.chat,
            participants,
            action
        })
    }
    if (typeof conn.onDelete !== 'function') return m.reply('Simulasi delete belum didukung klien ini.')
    return conn.onDelete(m)
}
handler.help = ['simulate <event> [@mention]']
handler.tags = ['owner', 'group']

handler.command = /^simulate$|^sim$/i
module.exports = handler

