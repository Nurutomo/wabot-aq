// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
import * as zapo from '../lib/simple.js';

let handler = async (m, { conn, text, usedPrefix }) => {

    function no(number) {
        if (!number) return '';
        return number.replace(/\s/g, '').replace(/[@+-]/g, '').replace(/[^0-9]/g, '');
    }

    let who = '';

    if (m.mentionedJid && m.mentionedJid.length > 0) {
        who = m.mentionedJid[0];
    } else if (text) {
        let cleaned = no(text);
        if (cleaned) {
            who = cleaned + '@s.whatsapp.net';
        }
    }

    if (!who) {
        return conn.reply(m.chat, `*『 G A G A L 』*\n\n${usedPrefix}unprem @tag / nomor\n\n*Contoh:*\n${usedPrefix}unprem @user\n${usedPrefix}unprem 6285764068784`, m);
    }

    if (who.endsWith('@lid')) {
        // translate LID → nomor via getJid (kalau belum bisa di-resolve, biarkan)
        who = (typeof conn.getJid === 'function' ? conn.getJid(who) : null) || who; // getJid tak ada di LegacyClient
    }

    if (!global.db.data.users[who]) {
        return conn.reply(m.chat, `❌ User dengan ID ${who.split('@')[0]} tidak ditemukan di database.`, m);
    }

    global.db.data.users[who].premium = false;
    global.db.data.users[who].premiumTime = 0;

    await conn.reply(m.chat, `*Berhasil menghapus akses premium untuk @${who.split('@')[0]}.*`, m, {
        contextInfo: { mentionedJid: [who] }
    });
};

handler.help = ['unprem'];
handler.tags = ['owner'];
handler.command = /^unprem$/i; // [Stage 11 Batch E] delprem dicopot: sudah dipakai plugins/owner/delprem.js target
handler.owner = true;
handler.rowner = true // [Stage 11 Batch E] owner-gating target: rowner, bukan owner saja
handler.fail = null;

export default handler;
