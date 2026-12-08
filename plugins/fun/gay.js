// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/fun/gay.js -> plugins/fun/gay.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
const config = require('../../lib/xorizn/nimbus-config.js');
const pluginConfig = {
    // [Audit bentrok 2026-12-04] 'howgay' milik plugins/random/how.js (keluarga how*)
    // dan 'gay' milik plugins/tools/gay.js (gambar kanvas).
    name: 'gaygrup',
    alias: [],
    category: 'fun',
    description: 'Menunjuk member paling gay di grup',
    usage: '.gay',
    isGroup: true,
    isBotAdmin: false,
    isAdmin: false,
    cooldown: 10,
    energi: 2,
    isEnabled: true
};

async function handler(m, { sock }) {
    if (!m.isGroup) return m.reply(config.messages.groupOnly);
    const groupMetadata = await sock.groupMetadata(m.chat);
    const participants = groupMetadata.participants;
    const member = participants.map(u => u.jid);
    const orang1 = member[Math.floor(Math.random() * member.length)];
    const orang2 = member[Math.floor(Math.random() * member.length)];
    const text = `@${orang1.split('@')[0]} *Nge gay sama* @${orang2.split('@')[0]}`;
    await m.reply(text, m.chat, { mentions: [orang1, orang2] })
}

module.exports = wrapRichbot(pluginConfig, handler);
