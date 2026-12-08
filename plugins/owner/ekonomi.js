// Stage 5 Batch C #100 — kelola saldo ekonomi (adaptasi HITOSHIMD-V4 plugins/owner/ekonomi.js, MIT)
// Perubahan dari sumber: sumber memakai file ekonomi.json terpisah
// (library/ekonomi) dengan field money/bank/inventory/transaksi. Target tidak
// punya sistem itu; ekonomi target hidup di global.db.data.users (field money,
// dipakai game/RPG). Adaptasi memakai global.db.data.users, field bank dibuat
// malas (lazy, default 0) karena handler target belum menginisialisasi bank.
// resetsaldo hanya me-nol-kan money+bank (field Hitoshi lain tidak ada di target).
// Gate: handler.rowner (sumber memakai isCreator).
function resolveTarget(m, args) {
    if (m.mentionedJid && m.mentionedJid[0]) return { target: m.mentionedJid[0], rest: args.slice(1) }
    if (m.quoted && m.quoted.sender) return { target: m.quoted.sender, rest: args.slice(0) }
    if (args[0] && /^\+?[0-9]{6,15}$/.test(args[0].replace(/[^0-9+]/g, ''))) {
        return { target: args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net', rest: args.slice(1) }
    }
    return { target: '', rest: args }
}

const fmt = n => Math.floor(Number(n) || 0).toLocaleString('id-ID')

let handler = async (m, { conn, command, args, usedPrefix }) => {
    const _ALIASMAP = { 'addm': 'addmoney', 'delm': 'delmoney', 'addb': 'addbank', 'delb': 'delbank', 'rst': 'resetsaldo' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    const cmd = String(command).toLowerCase()
    const { target, rest } = resolveTarget(m, args)
    if (!target) {
        return m.reply(
            `Format: ${usedPrefix}${cmd} <@tag/nomor> <jumlah>\n` +
            `Atau reply pesan orangnya lalu ketik: ${usedPrefix}${cmd} <jumlah>`
        )
    }
    if (!global.db.data.users) global.db.data.users = {}
    if (!global.db.data.users[target]) global.db.data.users[target] = { money: 0, bank: 0 }
    const u = global.db.data.users[target]
    if (typeof u.money !== 'number') u.money = 0
    if (typeof u.bank !== 'number') u.bank = 0

    if (cmd === 'resetsaldo') {
        u.money = 0
        u.bank = 0
        if (global.db.write) await global.db.write().catch(() => {})
        return conn.reply(m.chat, `✅ Saldo @${target.split('@')[0]} berhasil direset ke 0.`, m, { contextInfo: { mentionedJid: [target] } })
    }

    const amount = parseInt(String(rest[0] || '').replace(/[^0-9]/g, ''), 10)
    if (!amount || amount <= 0) {
        return m.reply(`Jumlah tidak valid.\nContoh: ${usedPrefix}${cmd} @tag 100000`)
    }

    if (cmd === 'addmoney') u.money = Math.max(0, u.money + amount)
    else if (cmd === 'delmoney') u.money = Math.max(0, u.money - amount)
    else if (cmd === 'addbank') u.bank = Math.max(0, u.bank + amount)
    else if (cmd === 'delbank') u.bank = Math.max(0, u.bank - amount)
    if (global.db.write) await global.db.write().catch(() => {})

    return conn.reply(m.chat,
        `✅ Berhasil\n` +
        `> ◦ Target : @${target.split('@')[0]}\n` +
        `> ◦ Cash   : *Rp${fmt(u.money)}*\n` +
        `> ◦ Bank   : *Rp${fmt(u.bank)}*`,
        m, { contextInfo: { mentionedJid: [target] } })
}

handler.help = ['addmoney <@tag> <jumlah>', 'delmoney <@tag> <jumlah>', 'addbank <@tag> <jumlah>', 'delbank <@tag> <jumlah>', 'resetsaldo <@tag>']
handler.tags = ['owner']
handler.command = /^(addmoney|delmoney|addbank|delbank|resetsaldo|addm|delm|addb|delb|rst)$/i
handler.rowner = true

module.exports = handler
