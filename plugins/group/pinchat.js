// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/pinchat.js -> plugins/group/pinchat.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Batch B Stage 9 (2026-11-29): adaptasi dari xorizn-bot
// src/engine/nimbus/plugins/group/pinchat.js.
// ADAPTASI (lokal, sebelum disalin):
// - `m.quoted.key.id` TIDAK ADA di target: smsg target tidak menyimpan
//   `.key` pada m.quoted. ID pesan yang di-reply diambil dari
//   `m.msg.contextInfo.stanzaId` (pola yang sama dipakai
//   plugins-foreign/RYO-YAMADA-MD/plugins/group/pinpesan.js Batch D dan
//   pola game-session.js / reactsticker.js). `participant` dari
//   contextInfo.participant (fallback m.quoted.sender); `fromMe` dihitung
//   dari nomor bot vs nomor pengirim pesan yang di-reply.
// - Kirim pin via socket Baileys mentah (`sock.sock || sock`): pin butuh
//   konten `{ pin, type, time }` apa adanya; lewat LegacyClient.sendMessage
//   2-argumen, buildContent akan mengubahnya jadi `{ text: '' }`
//   (cabang TEXT) sehingga pin hilang. Bentuk pin sendiri sudah sesuai
//   Baileys 7.0.0-rc14 (lib/Utils/messages.js: pinInChatMessage).
// - Selain itu verbatim (tanpa import, tanpa m.react).
const pluginConfig = {
    name: 'pinchat',
    alias: ['pinmsg', 'pinc'],
    category: 'group',
    description: 'Pin pesan penting di grup',
    usage: '.pinchat (reply pesan)',
    example: '.pinchat',
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    cooldown: 10,
    energi: 0,
    isEnabled: true,
    isAdmin: true,
    isBotAdmin: true
};

// CATATAN: alias 'pinpesan' DIBUANG — sudah dipakai Batch D paralel
// (plugins-foreign/RYO-YAMADA-MD/plugins/group/pinpesan.js,
// /^(pinpesan|unpinpesan)$/i, 2026-11-28 20:24).

const bare = (jid) => String(jid || '').split('@')[0].split(':')[0]

async function handler(m, { sock, args }) {
    const ctxInfo = (m.msg && m.msg.contextInfo) || {}
    const stanzaId = ctxInfo.stanzaId || null
    if (!m.quoted || !stanzaId) {
        await m.reply(
            `⚠️ *ᴠᴀʟɪᴅᴀsɪ ɢᴀɢᴀʟ*\n\n` +
            `> Reply pesan yang ingin di-pin!\n\n` +
            `*Cara penggunaan:*\n` +
            `> Reply pesan → ketik \`.pinchat\`\n` +
            `> Optional: \`.pinchat 24\` (pin 24 jam)`
        );
        return;
    }

    let duration = 86400;
    if (args && args.length > 0 && args[0]) {
        const hours = parseInt(args[0]);
        if (!isNaN(hours) && hours >= 1 && hours <= 720) {
            duration = hours * 3600;
        }
    }

    try {
        const raw = (sock && sock.sock) || sock
        const botNum = bare(sock?.user?.jid || sock?.user?.id || '')
        const quotedSender = ctxInfo.participant || m.quoted.sender
        const pinKey = {
            remoteJid: m.chat,
            fromMe: !!botNum && bare(quotedSender) === botNum,
            id: stanzaId,
            participant: quotedSender
        };

        await raw.sendMessage(m.chat, {
            pin: pinKey,
            type: 1,
            time: duration
        });

        const successMsg = `✅ Success pin pesan ini`;
        await m.reply(successMsg, m.chat, { mentions: [m.sender] })

    } catch (error) {
        await m.reply(
            `❌ *ᴇʀʀᴏʀ*\n\n` +
            `> Gagal mem-pin pesan.\n` +
            `> _${error.message}_`
        );
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
