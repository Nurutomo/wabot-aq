// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/group/close.js -> plugins/group/close.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// Batch B Stage 9 (2026-11-29): adaptasi dari richbot
// plugins/group/close.js.
// ADAPTASI (lokal, sebelum disalin):
// - `m.groupMetadata` TIDAK ADA di target (smsg target tidak menyediakannya);
//   metadata grup diambil dari ctx `groupMetadata` dispatcher
//   (handler.js:214, sudah diproses legacyParticipants).
// - `sock.groupSettingUpdate` TIDAK ADA di LegacyClient (probe: undefined);
//   dipanggil lewat socket Baileys mentah (`sock.sock || sock`, pola lokal
//   plugins/group/joinreq.js dkk.).
// - Selain itu verbatim (tanpa import, tanpa m.react).
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: 'close',
    alias: ['tutup', 'closegroup', 'tutupgroup', 'clo', 'tutu'],
    category: 'group',
    description: 'Menutup grup agar hanya admin yang bisa chat',
    usage: '.close',
    example: '.close',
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

async function handler(m, { sock, groupMetadata }) {
    try {
        const groupMeta = groupMetadata || m.groupMetadata || {};

        if (groupMeta.announce) {
            await m.reply(
                `⚠️ *ᴠᴀʟɪᴅᴀsɪ ɢᴀɢᴀʟ*\n\n` +
                `> Grup sudah dalam keadaan \`tertutup\`.\n` +
                `> Hanya admin yang bisa mengirim pesan.`
            );
            return;
        }

        const raw = (sock && sock.sock) || sock
        await raw.groupSettingUpdate(m.chat, 'announcement');

        const senderNum = m.sender.split('@')[0];

        const successMsg = `✅ @${senderNum} telah menutup grup ini`;

        await m.reply(successMsg, m.chat, { mentions: [m.sender] })

    } catch (error) {
        await m.reply(
            `❌ *ᴇʀʀᴏʀ*\n\n` +
            `> Gagal menutup grup.\n` +
            `> _${error.message}_`
        );
    }
}
module.exports = wrapRichbot(pluginConfig, handler)