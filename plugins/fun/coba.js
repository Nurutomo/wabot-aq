// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot-fun/coba.js -> plugins/fun/coba.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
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
    name: 'coba',
    alias: ['try'],
    category: 'fun',
    description: 'Coba tanyakan sesuatu ke bot',
    usage: '.coba <pertanyaan>',
    example: '.coba tebak apa yang aku pikirkan',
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
    'Hmm, aku coba ya... Kamu lagi mikirin makanan!',
    'Aku tebak... Kamu lagi gabut!',
    'Coba ya... Kayaknya kamu lagi seneng!',
    'Hmm, aku rasa kamu lagi bingung.',
    'Aku coba nebak... Kamu lagi kangen seseorang?',
    'Kayaknya kamu lagi santai deh.',
    'Aku tebak kamu lagi scroll HP terus.',
    'Hmm, pasti lagi bosan ya?',
    'Coba ditebak... Kamu lagi pengen jalan-jalan!',
    'Aku rasa kamu lagi butuh hiburan.',
    'Hmm, kayaknya kamu lagi happy!',
    'Aku coba... Kamu pasti lagi penasaran!',
    'Tebakan aku: kamu lagi rebahan.',
    'Hmm, kamu mungkin lagi mikirin seseorang spesial.',
    'Aku coba: kamu lagi mau curhat?',
    'Kayaknya kamu lagi pengen main game!',
    'Hmm, aku tebak kamu lagi dengerin musik.',
    'Coba aku tebak... Kamu lagi di kamar!',
    'Aku rasa kamu lagi waiting for something.',
    'Hmm, tebakan aku: kamu butuh temen ngobrol!'
];

async function handler(m) {
    const text = m.text?.trim();

    if (!text) {
        return m.reply(`🎯 *ᴄᴏʙᴀ*\n\n> Masukkan sesuatu!\n\n*Contoh:*\n> .coba tebak apa yang aku pikirkan`);
    }

    const answer = answers[Math.floor(Math.random() * answers.length)];

    await m.reply(`${m.body.slice(1)}?
*${answer}*`);
}
module.exports = wrapRichbot(pluginConfig, handler)