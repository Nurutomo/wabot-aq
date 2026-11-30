// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 15 Batch D 2026-11-29] rpg-coinflip — RTXZY-MD plugins/rpg-coinflip.js (MIT).
// Adaptasi dari sumber:
// - 'wm'/'author' global telanjang (tidak ada di target; ReferenceError di ESM)
//   -> 'global.packname'/'global.author' (config.js target).
// - EKONOMI: hadiah sumber acak 0–100.000 money + 0–10.000 XP per lempar TANPA taruhan
//   (= faucet gratis, merusak ekonomi) -> diseragamkan: menang +1.000 money/+100 XP,
//   kalah −1.000 money/−100 XP (lantai 0). 'tiketcoin' dijaga init-nya (undefined -> 0).
// - 'conn.sendFile(..., text)' (caption = teks perintah) -> caption kosong + quote m.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Gambar koin flaticon terverifikasi HTTP 200 dari VPS.
// - Pasangan xorizn 'game/cf.js' TIDAK dipasang (kerang engine + 'cf' bentrok judi2);
//   'coinflip'/'putarkoin' dimiliki file ini.
const { Sticker, StickerTypes } = require('wa-sticker-formatter')

const WIN_MONEY = 1000
const WIN_EXP = 100

const handler = async (m, { conn, args, text }) => {
    const react = async (emoji) => {
        try {
            const raw = (conn && conn.sock) || conn
            if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
        } catch {}
    }
    var arr = ["atas", "bawah"];
    if (!arr.includes(args[0])) throw "Pilih Atas Atau Bawah? format .putarkoin atas/bawah";
    var terbang = arr[Math.floor(Math.random() * arr.length)];
    var res;
    var pesan;
    var stiker;
    var MiliSecond = 3000; //1 second

    let player = global.db && global.db.data && global.db.data.users
        ? global.db.data.users[m.sender]
        : null;
    if (!player) return m.reply('Kamu belum terdaftar di database.');

    if (terbang == "atas") {
        res = "https://cdn-icons-png.flaticon.com/512/1490/1490832.png";
        stiker = await createSticker(false, res, global.packname || 'wabot-aq', global.author || 'Nurutomo', 30);
        conn.sendFile(m.chat, stiker, 'sticker.webp', '', m);

        pesan = `*[ Menang ]*

Kamu Mendapatkan:
${new Intl.NumberFormat('en-US').format(WIN_MONEY)} Money
${new Intl.NumberFormat('en-US').format(WIN_EXP)} XP
`;

        setTimeout(function() {
            conn.reply(m.chat, pesan, m);
        }, MiliSecond);

        player.money = (player.money || 0) + WIN_MONEY;
        player.exp = (player.exp || 0) + WIN_EXP;
        player.tiketcoin = (player.tiketcoin || 0) + 1;
    } else if (terbang == "bawah") {
        res = "https://cdn-icons-png.flaticon.com/512/4315/4315581.png";
        stiker = await createSticker(false, res, global.packname || 'wabot-aq', global.author || 'Nurutomo', 30);
        conn.sendFile(m.chat, stiker, 'sticker.webp', '', m);

        pesan = `*[ Kalah ]*

Kamu Kehilangan:
${new Intl.NumberFormat('en-US').format(WIN_MONEY)} Money
${new Intl.NumberFormat('en-US').format(WIN_EXP)} XP
`;

        setTimeout(function() {
            conn.reply(m.chat, pesan, m);
        }, MiliSecond);

        player.money = Math.max(0, (player.money || 0) - WIN_MONEY);
        player.exp = Math.max(0, (player.exp || 0) - WIN_EXP);
        player.tiketcoin = Math.max(0, (player.tiketcoin || 0) - 1);
    }
}
handler.help = ["coinflip"];
handler.tags = ["rpg"];
handler.command = /^(coinflip|putarkoin)$|^coi$|^puta$/i;
handler.rpg = true
module.exports = handler;

async function createSticker(img, url, wm, author, quality) {
    let stickerMetadata = {
        type: 'full',
        pack: wm,
        author: author,
        quality
    };
    return (new Sticker(img ? img : url, stickerMetadata)).toBuffer();
}
