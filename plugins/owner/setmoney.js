// Stage 5 Batch C #118 — set/kurangi uang user (adaptasi ShiraoriBOT-V3 setmoney.js, MIT)
// Perubahan dari sumber: lib/findUser + lib/resolveTarget (Shiraori, tidak ada
// di target) diganti resolusi target inline (mention / reply / nomor / all).
// Target tidak punya conn.parseMention/conn.decodeJid, jadi nomor diparsing manual.
// 'all' hanya menyentuh user registered, seperti sumber. Gate: handler.rowner.
const fmt = n => Number(n || 0).toLocaleString('id-ID')

function resolveTarget(m, args) {
    if (m.mentionedJid && m.mentionedJid[0]) return { jid: m.mentionedJid[0], amountArg: args[1] }
    if (m.quoted && m.quoted.sender) return { jid: m.quoted.sender, amountArg: args[0] }
    const num = String(args[0] || '').replace(/[^0-9]/g, '')
    if (/^\d{6,15}$/.test(num)) return { jid: num + '@s.whatsapp.net', amountArg: args[1] }
    return { jid: null, amountArg: null }
}

async function saveDB() {
    try { await global.db.write() } catch (_) {}
}

let handler = async (m, { conn, command, args }) => {
    const _ALIASMAP = { 'sety': 'setmoney', 'red': 'reducemoney' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    const cmd = String(command).toLowerCase()
    const isSet = cmd === 'setmoney'
    const isAll = (args[0] || '').toLowerCase() === 'all'
    const amountArg = isAll ? args[1] : resolveTarget(m, args).amountArg
    const amount = parseInt(String(amountArg || '').replace(/[^0-9]/g, ''))

    if (isNaN(amount) || amount < 0) return m.reply(
        `❌ Format salah!\n\n` +
        `*.setmoney @user 5000* — set uang user\n` +
        `*.setmoney all 5000* — set semua user\n` +
        `*.reducemoney @user 500* — kurangi uang user\n` +
        `*.reducemoney all 500* — kurangi semua user`
    )

    const users = global.db.data.users || {}

    function applyMoney(user) {
        const before = user.money || 0
        let after
        if (isSet) { user.money = amount; after = amount }
        else { user.money = Math.max(0, (user.money || 0) - amount); after = user.money }
        return { before, after }
    }

    if (isAll) {
        const registered = Object.entries(users).filter(([, u]) => u.registered)
        if (!registered.length) return m.reply('❌ Belum ada user terdaftar.')
        let count = 0
        for (const [, u] of registered) { applyMoney(u); count++ }
        await saveDB()
        const action = isSet ? 'diset ke' : 'dikurangi'
        return m.reply(
            `✅ *Berhasil!*\n\n` +
            `👥 Total user: *${count}*\n` +
            `💰 Uang ${action}: *${fmt(amount)} koin*\n\n` +
            `_Semua user terdaftar terpengaruh_`
        )
    }

    const { jid } = resolveTarget(m, args)
    if (!jid) return m.reply(
        `❌ Target user tidak ditemukan atau gunakan *all*!\n\n` +
        `Contoh:\n` +
        `• *.setmoney @user 5000*\n` +
        `• *.setmoney 6281xxxx 5000*\n` +
        `• reply pesan user lalu *.setmoney 5000*\n` +
        `• *.reducemoney @user 500*`
    )
    const targetUser = users[jid]
    if (!targetUser) return m.reply('❌ User tidak ditemukan di database!')

    const { before, after } = applyMoney(targetUser)
    await saveDB()
    const action = isSet ? 'SET MONEY' : 'REDUCE MONEY'

    return conn.sendMessage(m.chat, {
        text:
            `╔══════════════════╗\n` +
            `  💰 *${action}*\n` +
            `╚══════════════════╝\n\n` +
            `👤 Target: @${jid.split('@')[0].split(':')[0]}\n` +
            `${isSet ? '📌' : '➖'} Jumlah: ${isSet ? '' : '-'}${fmt(amount)} koin\n` +
            `📊 Sebelum: ${fmt(before)} koin\n` +
            `💰 Sesudah: ${fmt(after)} koin`,
        mentions: [jid]
    }, { quoted: m })
}

handler.help = ['setmoney @user/reply/nomor/all <jml>', 'reducemoney @user/reply/nomor/all <jml>']
handler.tags = ['owner']
handler.command = /^(setmoney|reducemoney|sety|red)$/i
handler.rowner = true

module.exports = handler
