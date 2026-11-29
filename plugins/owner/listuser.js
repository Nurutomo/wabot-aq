// Stage 5 Batch C #99 — daftar user terdaftar (adaptasi ShiraoriBOT-V3 listfitur.js, MIT)
// Perubahan dari sumber: semua subcommand kini owner-only via handler.rowner
// (sumber membiarkan .totaluser tanpa cek owner); struktur global.db.data.users
// target sudah punya field yang dipakai (registered, name, age, level, role,
// exp, money, banned, regTime); premium dibaca dari global.prems target.
const { createHash } = require('crypto')

function formatDate(ts) {
    if (!ts || ts <= 0) return 'Tidak diketahui'
    return new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function timeAgo(ts) {
    if (!ts || ts <= 0) return '-'
    const diff = Date.now() - ts
    const d = Math.floor(diff / 86400000)
    const h = Math.floor((diff % 86400000) / 3600000)
    if (d > 0) return `${d} hari lalu`
    if (h > 0) return `${h} jam lalu`
    return 'Baru saja'
}

function getRegisteredUsers() {
    const users = global.db.data.users || {}
    return Object.entries(users)
        .filter(([, u]) => u.registered === true)
        .map(([jid, u]) => ({
            jid,
            number: jid.split('@')[0].split(':')[0],
            name: u.name || 'Tanpa Nama',
            age: u.age || 0,
            level: u.level || 0,
            role: u.role || 'Beginner',
            exp: u.exp || 0,
            money: u.money || 0,
            banned: u.banned || false,
            regTime: u.regTime || 0,
        }))
}

function isPremium(number) {
    const premList = (global.prems || []).map(v => String(v).replace(/[^0-9]/g, ''))
    return premList.includes(String(number).replace(/[^0-9]/g, ''))
}

let handler = async (m, { command, args, usedPrefix }) => {
    const _ALIASMAP = { 'lir': 'listuser', 'lsr': 'listusr', 'dar': 'daftaruser', 'ceku': 'cekuser', 'tota': 'totaluser' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    const cmd = command.toLowerCase()
    const filter = (args[0] || '').toLowerCase()

    if (/^totaluser$/.test(cmd)) {
        const allUsers = Object.values(global.db.data.users || {})
        const total = allUsers.length
        const registered = allUsers.filter(u => u.registered).length
        const unregistered = total - registered
        const banned = allUsers.filter(u => u.banned).length
        const premCount = (global.prems || []).length
        const avgLevel = registered > 0
            ? (allUsers.filter(u => u.registered).reduce((s, u) => s + (u.level || 0), 0) / registered).toFixed(1)
            : 0
        return m.reply(
            `╭─「 📊 *Statistik User* 」\n│\n` +
            `│  👥 *Total User:* ${total}\n` +
            `│  ✅ *Terdaftar:* ${registered}\n` +
            `│  ❌ *Belum Daftar:* ${unregistered}\n` +
            `│  ⭐ *Premium:* ${premCount}\n` +
            `│  🚫 *Banned:* ${banned}\n` +
            `│  📈 *Rata-rata Level:* ${avgLevel}\n│\n` +
            `╰─ Ketik *${usedPrefix}listuser* untuk detail`
        )
    }

    if (/^cekuser$/.test(cmd)) {
        const mentioned = m.mentionedJid && m.mentionedJid[0]
        const targetNum = mentioned || (args[0] ? args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net' : null)
        if (!targetNum) return m.reply(
            `❌ Tag atau sebut nomor user!\n\nContoh:\n` +
            `• *${usedPrefix}cekuser @user*\n` +
            `• *${usedPrefix}cekuser 628xxx*`
        )
        const jid = targetNum.includes('@') ? targetNum : targetNum + '@s.whatsapp.net'
        const user = (global.db.data.users || {})[jid] || (global.db.data.users || {})[jid.replace('@s.whatsapp.net', ':0@s.whatsapp.net')]
        if (!user) return m.reply(`❌ User tidak ditemukan di database.`)
        const number = jid.split('@')[0].split(':')[0]
        const sn = createHash('md5').update(jid).digest('hex').toUpperCase().slice(0, 16)
        const prem = isPremium(number)
        return m.reply(
            `╭─「 👤 *Detail User* 」\n│\n` +
            `│  📱 *Nomor:* ${number}\n` +
            `│  👤 *Nama:* ${user.name || '-'}\n` +
            `│  🎂 *Umur:* ${user.age || '-'} Tahun\n` +
            `│  ✅ *Status:* ${user.registered ? 'Terdaftar' : 'Belum Daftar'}\n` +
            `│  🎖️ *Role:* ${user.role || 'Beginner'}\n` +
            `│  📊 *Level:* ${user.level || 0}\n` +
            `│  ✉️ *EXP:* ${(user.exp || 0).toLocaleString('id-ID')}\n` +
            `│  💵 *Uang:* ${(user.money || 0).toLocaleString('id-ID')}\n` +
            `│  ⭐ *Premium:* ${prem ? 'Ya' : 'Tidak'}\n` +
            `│  🚫 *Banned:* ${user.banned ? 'Ya' : 'Tidak'}\n` +
            `│  📅 *Daftar:* ${formatDate(user.regTime)}\n` +
            `│  🔑 *SN:* ${sn}\n│\n` +
            `╰────────────────────`
        )
    }

    let users = getRegisteredUsers()
    if (filter === 'premium') users = users.filter(u => isPremium(u.number))
    else if (filter === 'banned') users = users.filter(u => u.banned)
    else if (filter === 'top') users = users.sort((a, b) => b.level - a.level || b.exp - a.exp).slice(0, 10)
    else users = users.sort((a, b) => b.regTime - a.regTime)

    if (!users.length) {
        const pesanKosong = { premium: 'Belum ada user premium.', banned: 'Tidak ada user yang dibanned.', top: 'Belum ada user terdaftar.' }
        return m.reply(`📭 ${pesanKosong[filter] || 'Belum ada user yang terdaftar.'}`)
    }

    const page = parseInt(args[filter ? 1 : 0]) || 1
    const perPage = 20
    const total = users.length
    const totalPage = Math.ceil(total / perPage)
    const start = (page - 1) * perPage
    const paged = users.slice(start, start + perPage)
    const judul = { premium: '⭐ Daftar User Premium', banned: '🚫 Daftar User Banned', top: '🏆 Top 10 User' }[filter] || '📋 Daftar User Terdaftar'
    const rows = paged.map((u, i) => {
        const no = start + i + 1
        const prem = isPremium(u.number) ? '⭐' : ''
        const ban = u.banned ? '🚫' : ''
        const status = prem || ban || '👤'
        return (
            `│  ${no}. ${status} *${u.name}* (${u.age}th)\n` +
            `│      📱 ${u.number}\n` +
            `│      Lv.${u.level} • ${u.role} • ${timeAgo(u.regTime)}`
        )
    }).join('\n│\n')

    return m.reply(
        `╭─「 ${judul} 」\n│\n` +
        rows + '\n│\n' +
        `├─ Total: *${total} user*\n` +
        (totalPage > 1
            ? `├─ Halaman ${page}/${totalPage}\n` +
              `├─ Next: *${usedPrefix}listuser ${filter || ''} ${page + 1}*\n`
            : '') +
        `╰─ *${usedPrefix}totaluser* untuk statistik\n` +
        `   *${usedPrefix}cekuser @tag* untuk detail user`
    )
}

handler.help = ['listuser', 'listuser premium', 'listuser banned', 'listuser top', 'cekuser @tag', 'totaluser']
handler.tags = ['owner']
handler.command = /^(listuser|listusr|daftaruser|cekuser|totaluser|lir|lsr|dar|ceku|tota)$/i
handler.rowner = true

module.exports = handler
