// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot-fun/haruskah.js -> plugins/fun/haruskah.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: 'haruskah',
    alias: ['harus', 'should', 'haru'],
    category: 'fun',
    description: 'Tanya bot haruskah sesuatu',
    usage: '.haruskah <pertanyaan>',
    example: '.haruskah aku menyatakan cinta?',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    isRegistered: true,
    cooldown: 3,
    energi: 0,
    isEnabled: true
};

const answers = [
    'Ya, harus!',
    'Tidak usah.',
    'Hmm, terserah kamu sih.',
    'Harus banget! Jangan ragu!',
    'Nggak harus juga.',
    'Kalau menurutmu perlu, lakukan!',
    'Pikir dulu baik-baik.',
    'Harus! Sekarang!',
    'Jangan, mending tunggu dulu.',
    'Harus, tapi hati-hati.',
    'Nggak harus, tapi boleh.',
    'Wajib!',
    'Hmm, skip aja deh.',
    'Lakukan kalau sudah yakin.',
    'Harus, demi masa depanmu!',
    'Nggak harus, santai aja.',
    'Go for it!',
    'Jangan buru-buru, pikir lagi.',
    'Tentu harus!',
    'Lihat situasinya dulu.'
];

async function handler(m) {
    const text = m.text?.trim();

    if (!text) {
        return m.reply(`⚖️ *ʜᴀʀᴜsᴋᴀʜ*\n\n> Masukkan pertanyaan!\n\n*Contoh:*\n> .haruskah aku menyatakan cinta?`);
    }

    const answer = answers[Math.floor(Math.random() * answers.length)];

    await m.reply(`${m.body.slice(1)}?
*${answer}*`);
}
module.exports = wrapRichbot(pluginConfig, handler)