// Stage 5 Batch C #124 — warn user (adaptasi games-wabot warn.js, GPL-3.0-or-later)
// KOORDINATOR: command dipersempit ke warnuser saja — .warn sudah dipakai plugins/group/warning.js (group-admin, kick di warn ke-3); bila tetap warn, satu perintah diproses dua handler dan user.warn naik 2x.
// Perubahan dari sumber: global.DATABASE -> global.db.data; field target
// adalah warn/banned (handler target menginisialisasi warn=0, banned=false),
// bukan Banneduser/BannedReason; teks jumlah warn diperbaiki (sumber menampilkan
// warn+1 padahal sudah ditambah — off-by-one); pemberitahuan DM ke user yang
// di-warn dibuang (target banuser.js juga tidak DM, hanya balas di chat);
// gate rowner — sumber handler.mods=true, di target dipersempit ke owner saja.
let handler = async (m, { args }) => {
    if (!args || !args[0]) throw 'Siapa yang mau di-warn?'
    let mention = (m.mentionedJid && m.mentionedJid[0]) || (args[0].replace(/[@.+-]/g, '').replace(' ', '') + '@s.whatsapp.net') || ''
    if (!mention) throw 'Tag salah satu lah'
    let users = global.db.data.users
    if (!(mention in users)) throw 'User tidak terdaftar dalam database!'
    let user = users[mention]
    if (user.banned) throw 'User sudah terbanned!'
    user.warn = (user.warn || 0) + 1
    if (user.warn >= 4) {
        user.banned = true
        user.warn = 0
        if (global.db.write) await global.db.write().catch(() => {})
        return m.reply('*Dia sudah terbanned, karena mendapatkan 4 warn*')
    }
    if (global.db.write) await global.db.write().catch(() => {})
    m.reply(`Berhasil warn. User sekarang punya *${user.warn}* warn (maksimal 4, lalu otomatis terbanned).`)
}

handler.help = ['warn @mention']
handler.tags = ['owner']
handler.command = /^warnuser$|^wr$/i
handler.rowner = true

module.exports = handler
