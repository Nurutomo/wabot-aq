// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/delppgc.js -> plugins/group/delppgc.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Batch B Stage 9 (2026-11-29): adaptasi dari xorizn-bot
// src/engine/nimbus/plugins/group/delppgc.js.
// ADAPTASI (lokal, sebelum disalin):
// - `sock.removeProfilePicture` TIDAK ADA di LegacyClient (conn yang
//   diterima plugin; diverifikasi dengan probe: typeof undefined).
//   Dipanggil lewat socket Baileys mentah (`sock.sock || sock`, pola lokal
//   plugins/group/joinreq.js dkk.); di Baileys 7.0.0-rc14
//   removeProfilePicture ada (lib/Socket/chats.js).
// - Selain itu verbatim (tanpa import, tanpa m.react).
const pluginConfig = {
    name: 'delppgc',
    alias: ['delprofilegc', 'delppgroup', 'hapusppgc', 'dlpp', 'dgc', 'dup', 'hac'],
    category: 'group',
    description: 'Menghapus foto profil grup',
    usage: '.delppgc',
    example: '.delppgc',
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    isAdmin: true,
    isBotAdmin: true,
    cooldown: 10,
    energi: 0,
    isEnabled: true
}

async function handler(m, { sock }) {
    try {
        const raw = (sock && sock.sock) || sock
        await raw.removeProfilePicture(m.chat)

        await m.reply(
            `✅ PP Grup sekarang sudah botak`
        )
    } catch (error) {
        await m.reply(
            `❌ *ɢᴀɢᴀʟ*\n\n` +
            `> Tidak dapat menghapus foto grup.\n` +
            `> _${error.message}_`
        )
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
