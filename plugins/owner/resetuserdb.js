// Stage 5 Batch C #98 — reset user/chat dari database (adaptasi games-wabot resetspesificdb.js, GPL-3.0-or-later)
// Perubahan dari sumber: global.DATABASE -> global.db.data; konfirmasi tombol
// (conn.sendButton, tidak ada di target Baileys 7) diganti konfirmasi teks YA/TIDAK
// via handler.all; gate rowner (sumber sudah rowner).
let confirmation = {}
let timeout = 60 * 1000
let handler = async (m, { usedPrefix, command, conn, text }) => {
    const _ALIASMAP = { 'rsts': 'resetuserdatabase', 'reb': 'resetuserdb', 'rer': 'resetuser', 'rstc': 'resetchatdatabase', 'rdb': 'resetchatdb', 'ret': 'resetchat' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    if (m.sender in confirmation) return conn.reply(m.chat, 'Konfirmasi dulu perintah sebelumnya (balas YA / TIDAK).', m)
    let isChat = /chat/i.test(command)
    let number = isChat
        ? (text ? text.replace(/\s/g, '').replace(/([+-])/g, '') : m.chat)
        : (m.mentionedJid && m.mentionedJid.length ? m.mentionedJid[0]
            : (m.quoted && m.quoted.sender ? m.quoted.sender
                : (text ? text.replace(/\s/g, '').replace(/([+-])/g, '') : '')))
    if (!number) throw `Pakai format: ${usedPrefix}${command} <jid>\nContoh: ${usedPrefix}${command} 62xxxxxx`
    if (!isChat && !/@s\.whatsapp\.net/i.test(number)) number = number + '@s.whatsapp.net'
    else if (isChat && !/@g\.us|@s\.whatsapp\.net/i.test(number)) {
        number = number + '@g.us'
        let isGroup = await conn.groupMetadata(number).catch(_ => false)
        if (!isGroup) number = number.replace(/@g\.us/i, '') + '@s.whatsapp.net'
    }
    let db = global.db.data[isChat ? 'chats' : 'users']
    if (!db || !(number in db)) throw 'JID tidak ada di database!'
    confirmation[m.sender] = {
        isChat, number,
        timeout: setTimeout(() => { delete confirmation[m.sender] }, timeout)
    }
    await conn.reply(m.chat, `Yakin mau hapus ${isChat ? 'chat' : 'user'} ${number} dari database?\nBalas *YA* untuk lanjut atau *TIDAK* untuk batal (60 detik).`, m)
}

handler.all = async (m) => {
    if (!(m.sender in confirmation)) return
    if (!m.text) return
    let t = m.text.trim().toLowerCase()
    if (t !== 'ya' && t !== 'tidak') return
    let { isChat, number, timeout: to } = confirmation[m.sender]
    clearTimeout(to)
    delete confirmation[m.sender]
    if (t === 'ya') {
        global.db.data[isChat ? 'chats' : 'users'][number] = {}
        if (global.db.write) await global.db.write().catch(() => {})
        await m.reply(`Berhasil hapus ${isChat ? 'chat' : 'user'} ${number} dari database!`)
    } else {
        await m.reply(`Batal hapus ${isChat ? 'chat' : 'user'} ${number} dari database.`)
    }
}

handler.help = ['resetuser <jid>', 'resetchat <jid>']
handler.tags = ['owner']
handler.command = /^reset(user|chat)(d(atabase|b))?$|^rsts$|^reb$|^rer$|^rstc$|^rdb$|^ret$/i
handler.rowner = true

module.exports = handler
