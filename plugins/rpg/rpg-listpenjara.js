// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
let handler = async (m, { conn, usedPrefix }) => {

    let user = global.db.data.users[m.sender]
  if (typeof user.job !== 'string') user.job = '-'

    if (user.job !== 'polisi') throw 'Anda harus menjadi polisi untuk melakukan tindakan ini.'
    
    let penjaraList = Object.entries(global.db.data.users).filter(user => user[1].jail)

    conn.reply(m.chat, `
乂 • *P E N J A R A*\n
- Total : _${penjaraList.length} User_
 ${penjaraList ? '\n' + penjaraList.map(([jid], i) => `
 ${i + 1}. @${jid.split`@`[0]}
`.trim()).join('\n') : ''}
`, m)
}
handler.help = ['listpenjara']
handler.tags = ['rpg']
handler.command = /^penjaralist|listpenjara$/i
handler.rpg = true
module.exports = handler