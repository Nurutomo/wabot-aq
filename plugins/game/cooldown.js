// Adaptasi dari games-wabot plugins/cooldown.js (2022) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan:
// - require('./adventure' | './daily' | './weekly' | './monthly') sumber (file sefolder di
//   games-wabot, tidak ada di target) -> cooldown dibaca dari plugin TARGET:
//   adventure/weekly/monthly dari handler.cooldown plugin rpg target, daily 86400000 inline
//   (plugins/rpg/daily.js target tidak mengekspor cooldown; nilainya 86400000 di kodenya).
// - global.DATABASE._data.users -> global.db.data.users.
// - PERBAIKAN BUG SUMBER: variabel `author` tidak pernah didefinisikan (ReferenceError saat
//   command dijalankan) dan conn.sendButton dipanggil dengan signature sumber yang tidak
//   cocok dengan sendButton target -> diganti conn.reply teks biasa.
// - Guard bila user belum ada di DB.
// Perilaku lain dipertahankan. Command: cd, cooldown.
const cooldowns = {
    lastadventure: {
        name: 'adventure',
        cooldown: require('../rpg/adventure').cooldown
    },
    lastclaim: {
        name: 'claim',
        // plugins/rpg/daily.js target tidak mengekspor cooldown; nilai di kodenya 86400000 (1 hari)
        cooldown: 86400000
    },
    lastweekly: {
        name: 'weekly',
        cooldown: require('../rpg/weekly').cooldown
    },
    lastmonthly: {
        name: 'monthly',
        cooldown: require('../rpg/monthly').cooldown
    }
}
let handler = async (m, { conn, usedPrefix }) => {
    const user = global.db.data.users[m.sender] || {}
    let str = `
*—「 🕖 Cooldown 」—*
${Object.entries(cooldowns).map(([d, { name, cooldown }]) => `*Last ${name}:* ${new Date() - (user[d] || 0) >= cooldown ? '✅' : '❌'}`).join('\n')}
`.trim()
    conn.reply(m.chat, str, m)
}
handler.help = ['cd', 'cooldown']
handler.tags = ['rpg']
handler.command = /^(cd|cooldown|coo)$/i
module.exports = handler
