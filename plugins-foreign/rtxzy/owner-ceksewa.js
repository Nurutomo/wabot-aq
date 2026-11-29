// Adaptasi Stage 11 Batch D (2026-11-29) dari RTXZY-MD (MIT) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: plugins/owner-ceksewa.js. Dipasang via adapter ESM
// (lib/plugin-compat.js). Patch lokal: alias listsewa dipangkas (bentrok addsewa.js); nama grup via ChatStore.get().metadata.subject.
import * as zapo from '../lib/simple.js';

function msToDate(ms) {
    let temp = ms;
    let days = Math.floor(temp / (24 * 60 * 60 * 1000));
    let daysms = temp % (24 * 60 * 60 * 1000);
    let hours = Math.floor(daysms / (60 * 60 * 1000));
    let hoursms = daysms % (60 * 60 * 1000);
    let minutes = Math.floor(hoursms / (60 * 1000));
    let minutesms = hoursms % (60 * 1000);
    let sec = Math.floor(minutesms / 1000);
    return `${days} hari ${hours} jam ${minutes} menit`;
}

let handler = async (m, { conn, text, command, usedPrefix }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'cksw': 'ceksewa' };
  command = _ALIASMAP[command] || command;
  const { proto } = zapo;
  
    let who = text;
    switch (command) {
        case 'ceksewa':
            if (!text) throw `Contoh penggunaan: ${usedPrefix + command} <nomor urut>\n\nGunakan *${usedPrefix}listsewa* untuk melihat daftar grup sewa aktif.`;
            if (!/^\d+$/.test(who)) throw "Nomor urut harus berupa angka!";

            let sewaListCek = Object.entries(global.db.data.chats)
                .filter(([_, chat]) => chat.expired && chat.expired > Date.now())
                .map(([id, _]) => id);

            let index = parseInt(who) - 1;
            if (index < 0 || index >= sewaListCek.length) throw "Nomor urut tidak valid!";

            let chatId = sewaListCek[index];
            let chatData = global.db.data.chats[chatId];
            let remainingTime = chatData.expired - Date.now();
            let groupInfo = conn.chats.get(chatId);
            let name = groupInfo?.metadata?.subject || 'Tidak Dikenal'; // [Batch D] conn.chats adalah ChatStore (Map); akses [] selalu undefined

            await conn.reply(m.chat, `Informasi Sewa Grup *${name}*:\n\n*ID*: ${chatId}\n*Sisa Waktu*: ${msToDate(remainingTime)}`, m);
            break;
    }
};

handler.help = ['ceksewa <nomor urut>']; // [Batch D] daftar sewa: .listsewa (addsewa.js target)
handler.tags = ['owner'];
handler.command = /^(ceksewa|csewa)$|^cksw$/i; // [Batch D] 'listsewa' dipangkas: sudah dipakai plugins/owner/addsewa.js
handler.owner = true

export default handler;
