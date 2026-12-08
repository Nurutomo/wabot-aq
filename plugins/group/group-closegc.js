// [Stage 15 Batch E 2026-11-29] adapter ESM dari RTXZY-MD
// plugins/group-closegc.js (MIT, atribusi dipertahankan).
// Perubahan dari sumber:
// - Perintah DIUBAH NAMA (deterministik): 'aktif'/'mati' -> 'aktifclosegc'/
//   'maticlosegc'. 'aktif' sudah dipakai plugins/group/topchat.js lokal
//   (topchat/aktif/topaktif); pasangan aktif/mati tidak bisa dipangkas sebelah
//   karena fiturnya atomik (nyalakan + matikan). Pemakaian baru:
//   .aktifclosegc <jam tutup>|<jam buka>  |  .maticlosegc
// - BUG SUMBER DIPERBAIKI: setInterval di tingkat modul memanggil
//   checkGroupsStatus(conn) dengan 'conn' yang TIDAK ADA di scope modul
//   (conn hanya parameter handler) -> ReferenceError tiap menit. Sekarang
//   koneksi disimpan saat handler pertama kali dipanggil, interval baru
//   dipasang sekali setelah itu (interval hilang saat bot restart sampai
//   perintah pertama dijalankan lagi).
// - conn.groupSettingUpdate / conn.sendMessage tidak ada di LegacyClient ->
//   socket Baileys mentah (conn.sock) untuk keduanya.
// - isAdmin/isOwner dari ctx dispatcher (m.isAdmin/m.isOwner tidak ada di m
//   target); throw string diteruskan ke dispatcher (dibalas ke pengirim).
const moment = require('moment-timezone');

const timeZone = 'Asia/Jakarta';

// Koneksi disimpan dari pemanggilan handler pertama (lihat catatan header).
let _conn = null;
let _timer = null;

let handler = async (m, { conn, command, args, isOwner, isAdmin, usedPrefix }) => {
    // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
    const _ALIASMAP = { 'akti': 'aktifclosegc', 'mtc': 'maticlosegc' };
    command = _ALIASMAP[command] || command;
    if (!_conn) {
        _conn = conn;
        if (!_timer) _timer = setInterval(() => { checkGroupsStatus(_conn).catch(() => {}); }, 60000);
    }
    let chat = global.db.data.chats[m.chat];
    if (!chat) chat = global.db.data.chats[m.chat] = {};
    if (!m.isGroup) throw 'Perintah ini hanya bisa digunakan di grup!';
    if (!(isAdmin || isOwner)) throw 'Perintah ini hanya bisa digunakan oleh admin grup!';

    if (command === 'aktifclosegc') {
        if (!args[0]) throw `Format salah! Gunakan *${usedPrefix + command} jam tutup|jam buka*\nContoh: ${usedPrefix + command} 21|5`;
        let [closeTime, openTime] = args[0].split('|').map(Number);
        if (isNaN(closeTime) || isNaN(openTime)) throw 'Jam tutup dan buka harus berupa angka!';
        chat.autoGc = { closeTime, openTime };
        m.reply(`Auto group close/open diaktifkan. Grup akan tutup pukul ${closeTime}:00 dan buka pukul ${openTime}:00.`);
    } else if (command === 'maticlosegc') {
        delete chat.autoGc;
        m.reply('Auto group close/open dinonaktifkan.');
    }
};

handler.command = /^(aktifclosegc|maticlosegc)$|^akti$|^mtc$/i;
handler.help = ['aktifclosegc jam tutup|jam buka', 'maticlosegc'];
handler.tags = ['group'];
handler.admin = true;
handler.group = true;

module.exports = handler


const checkGroupsStatus = async (conn) => {
    const raw = (conn && conn.sock) || conn;
    const currentHour = moment().tz(timeZone).hour();

    for (const chatId of Object.keys(global.db.data.chats)) {
        const chat = global.db.data.chats[chatId];
        if (!chat.autoGc) continue;

        const { closeTime, openTime } = chat.autoGc;

        if (currentHour === closeTime && chat.groupStatus !== 'closed') {
            try {
                await raw.groupSettingUpdate(chatId, 'announcement');
                await raw.sendMessage(chatId, { text: `( OTOMATIS ) 𝖦𝖱𝖮𝖴𝖯 𝖢𝖫𝖮𝖲𝖤, 𝖣𝖠𝖭 𝖠𝖪𝖠𝖭 𝖣𝖨𝖡𝖴𝖪𝖠 𝖩𝖠𝖬 ${openTime}:00 𝖶𝖨𝖡` });
                chat.groupStatus = 'closed';
            } catch (error) {
                console.error(`Error closing group ${chatId}:`, error);
            }
        }

        if (currentHour === openTime && chat.groupStatus !== 'opened') {
            try {
                await raw.groupSettingUpdate(chatId, 'not_announcement');
                await raw.sendMessage(chatId, { text: `( OTOMATIS ) 𝖦𝖱𝖮𝖴𝖯 𝖮𝖯𝖤𝖭, 𝖣𝖠𝖭 𝖠𝖪𝖠𝖭 𝖣𝖨𝖳𝖴𝖳𝖴𝖯 𝖩𝖠𝖬 ${closeTime}:00 𝖶𝖨𝖡` });
                chat.groupStatus = 'opened';
            } catch (error) {
                console.error(`Error opening group ${chatId}:`, error);
            }
        }
    }
};
