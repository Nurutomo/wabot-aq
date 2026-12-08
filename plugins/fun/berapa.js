// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot-fun/berapa.js -> plugins/fun/berapa.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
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
    name: 'berapa',
    alias: ['howmuch', 'howmany', 'howm', 'hwm'],
    category: 'fun',
    description: 'Tanya bot berapa sesuatu',
    usage: '.berapa <pertanyaan>',
    example: '.berapa umur jodohku?',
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
    '1',
    '7',
    '12',
    '21',
    '99',
    '69',
    '100',
    '50',
    '25',
    '1000',
    '5',
    '17',
    '88',
    '33',
    'nothing (jawabannya selalu nothing)',
    'Banyak banget!',
    'Cuma sedikit.',
    'Tak terhitung!',
    'Hmm, sekitar 10-an.',
    'Lebih dari yang kamu kira!',
    'Gak tau ah, males'
];

async function handler(m) {
    const text = m.text?.trim();

    if (!text) {
        return m.reply(`🔢 *ʙᴇʀᴀᴘᴀ*\n\n> Masukkan pertanyaan!\n\n*Contoh:*\n> .berapa umur jodohku?`);
    }

    const answer = answers[Math.floor(Math.random() * answers.length)];

    await m.reply(`${m.body.slice(1)}?
*${answer}*`);
}
module.exports = wrapRichbot(pluginConfig, handler)