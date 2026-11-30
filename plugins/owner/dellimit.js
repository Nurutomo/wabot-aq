// Stage 5 Batch C #125 — kurangi limit user (adaptasi xorizn-bot dellimit.js, ISC)
// Perubahan dari sumber: lib/db + lib/engine/core xorizn (tidak ada di target)
// diganti global.db.data.users target (field limit, default 10 di handler).
// Gate: handler.rowner (sumber owner).
let handler = async (m, { text, usedPrefix, command }) => {
    let target = m.quoted ? m.quoted.sender : (m.mentionedJid && m.mentionedJid[0])
    let amount = 0
    const args = (text || '').trim().split(/\s+/).filter(Boolean)

    if (target) {
        amount = parseInt(args[0]) || parseInt(args[1])
    } else if (args[0] && args[1]) {
        target = args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net'
        amount = parseInt(args[1])
    }

    if (!target || isNaN(amount) || amount <= 0) {
        return m.reply(
            `*Format salah!*\n\n` +
            `Contoh pemakaian:\n` +
            `• Reply pesan: \`${usedPrefix + command} 10\`\n` +
            `• Tag orang: \`${usedPrefix + command} 10 @user\`\n` +
            `• Ketik nomor: \`${usedPrefix + command} 6285181833750 10\``
        )
    }

    const users = global.db.data.users || {}
    if (!users[target]) return m.reply('❌ User tidak ditemukan di database!')
    users[target].limit = Math.max(0, (users[target].limit || 0) - amount)
    if (global.db.write) await global.db.write().catch(() => {})
    return m.reply(`✅ Berhasil mengurangi *-${amount}* limit dari @${target.split('@')[0]}.\nSisa limit sekarang: *${users[target].limit}*`, m.chat, { contextInfo: { mentionedJid: [target] } })
}

handler.help = ['dellimit <jumlah> @user']
handler.tags = ['owner']
handler.command = /^dellimit$|^dll$/i
handler.rowner = true

module.exports = handler
