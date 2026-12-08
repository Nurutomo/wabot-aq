// Adaptasi Stage 11 Batch A (2026-11-29) dari RTXZY-MD
// plugins/owner-delexpired.js — hapus masa sewa (expired) sebuah grup.
// Perubahan vs sumber (agar jalan di target wabot-aq):
// - Alias `delsewa` DICOPOT: sudah dipakai plugins/owner/addsewa.js
//   (/^(addsewa|listsewa|delsewa)$/i); perintah tersisa hanya `delexpired`.
// - Guard: bila chat target tidak ada di global.db.data.chats (mis. perintah
//   dari private chat tanpa argumen), balas pesan penggunaan — sumber akan
//   TypeError di `global.db.data.chats[who].expired`.
// - Logika sumber yang degeneratif (kedua cabang if/else sama-sama
//   `expired = false`) disederhanakan menjadi `expired = 0`, nilai yang
//   dipakai addsewa.js / plugins/group/expired.js sebagai "tanpa sewa".
// - Fungsi msToDate yang tidak terpakai di sumber dibuang.
// Owner-only: handler.rowner = true, ditegakkan handler.js lewat
// lib/permission.js checkAccess (isROwner).
let handler = async (m, { conn, args, usedPrefix, command }) => {
    let who
    if (m.isGroup) who = args[0] ? args[0] : m.chat
    else who = args[0]

    if (!who) return conn.reply(m.chat, `Contoh: ${usedPrefix}${command} <id grup>`, m)
    const chats = global.db.data.chats || {}
    if (!chats[who]) return conn.reply(m.chat, `Grup ${who} tidak ada di database.`, m)
    chats[who].expired = 0
    conn.reply(m.chat, `Berhasil menghapus hari kadaluarsa untuk Grup ini`, m)
}
handler.help = ['delexpired']
handler.tags = ['owner']
handler.command = /^(delexpired)$|^dlx$/i
handler.rowner = true

module.exports = handler
