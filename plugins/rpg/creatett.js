// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage10-BatchF] Disalin dari RYO-YAMADA-MD tanpa perubahan isi (lolos audit: tanpa hook global, tanpa global asing, field DB target tersedia/diinisiasi sendiri).
let handler = async (m, { text, usedPrefix, command }) => {
    let who = m.sender;
    const user = global.db.data.users[who];

    if (user.tiktok && user.tiktok.username) {
        return m.reply('❌ Anda sudah memiliki akun TikTok! Gunakan perintah *.akuntt* untuk melihat profil Anda.');
    }

    if (!text) {
        return m.reply(`❗ Nama pengguna tidak boleh kosong.\nGunakan contoh: *${usedPrefix + command} NamaTikTok*`);
    }

    user.tiktok = {
        username: text.trim(),
        followers: 0,
        following: 0,
        likes: 0,
        posts: 0,
        views: 0,
        live: false,
        lastLive: 0,
    };

    m.reply(`
🎉 **Akun TikTok Berhasil Dibuat!**

👤 Username: ${user.tiktok.username}
👥 Followers: 0
❤️ Likes: 0
🎥 Views: 0
📁 Posts: 0
`);
};

handler.help = ['creatett <username>'];
handler.tags = ['rpg'];
handler.command = /^(creatett|crtt)$/i;

module.exports = handler