// Adaptasi dari games-wabot (commit 104c43f, 2022-05-29) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan: path database lama -> global.db.data; tombol
// buttonsMessage (tidak ada di shim Baileys 7) diganti balasan teks
// biasa berisi klaim yang sedang tersedia.
const cooldown = 2592000000
let handler = async (m, { conn, usedPrefix }) => {
    let user = global.db.data.users[m.sender]
    let _timers = (cooldown - (new Date - user.lastmonthly))
    let timers = clockString(_timers)
    if (new Date - user.lastmonthly > cooldown) {
        conn.reply(m.chat, `Anda sudah mengklaim dan mendapatkan 100000 💵money, 5 🎁Legendary crate dan 3 📦Pet crate`, m)
        user.money += 100000
        user.legendary += 5
        user.pet += 3
        user.lastmonthly = new Date * 1
    } else {
        m.reply(`silahkan tunggu *🕒${timers}* lagi untuk bisa mengclaim lagi` + claimTersedia(user, usedPrefix))
    }
}
handler.help = ['monthly']
handler.tags = ['rpg']
handler.command = /^(monthly|mon)$/i

handler.cooldown = cooldown

module.exports = handler

function clockString(ms) {
    let h = Math.floor(ms / 3600000)
    let m = Math.floor(ms / 60000) % 60
    let s = Math.floor(ms / 1000) % 60
    console.log({ ms, h, m, s })
    return [h, m, s].map(v => v.toString().padStart(2, 0)).join(':')
}

// Klaim lain yang sudah bisa diambil saat ini, sebagai teks (pengganti tombol).
function claimTersedia(user, usedPrefix) {
    let list = []
    if (new Date - user.lastmonthly > 2592000000) list.push(`${usedPrefix}monthly`)
    if (new Date - user.lastweekly > 604800000) list.push(`${usedPrefix}weekly`)
    if (new Date - user.lastclaim > 86400000) list.push(`${usedPrefix}claim`)
    if (!list.length) return ''
    return '\n\nYang sudah bisa diklaim:\n' + list.map(v => `• ${v}`).join('\n')
}
