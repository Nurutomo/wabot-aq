// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/stalker/daftartt.js -> plugins/stalker/daftartt.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const pluginConfig = {
    name: 'daftartiktok',
    alias: ['daftartt', 'regtt', 'dafk', 'dtt'],
    category: 'stalker',
    description: 'Mendaftarkan username TikTok ke database user',
    usage: '.daftartt <username>',
    example: '.daftartt faizprst7',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

async function handler(m, { args, usedPrefix, sock }) {
    let user = global.db.data.users[m.sender]
    if (!user) return m.reply('❌ Data user tidak ditemukan!')

    // ===== INIT DATA =====
    if (!user.tiktok) {
        user.tiktok = {
            username: null,
            registered: false
        }
    }

    let username = args[0]

    if (!username) {
        return m.reply(`❌ Masukkan username TikTok!\n\nContoh:\n${usedPrefix}daftartt faizprst7`)
    }

    // bersihin @ kalau ada
    username = username.replace('@', '').trim()

    // validasi sederhana
    if (username.length < 2) {
        return m.reply('❌ Username tidak valid!')
    }

    // simpan
    user.tiktok.username = username
    user.tiktok.registered = true

    m.reply(`
✅ *BERHASIL DAFTAR TIKTOK*

👤 Username: @${username}

`)
}

module.exports = wrapRichbot(pluginConfig, handler);
