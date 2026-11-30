// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/search/animeapaini.js -> plugins/search/animeapaini.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch D 2026-11-29] animeapaini — xorizn nimbus plugins/search/animeapaini.js; m.isImage/m.quoted.type tak ada di target smsg -> isMedia+mtype; preview 18+ tidak dikirim; m.react -> m.react?.().
const axios = require('axios');
const FormData = require('form-data');
const config = require('../../lib/xorizn/nimbus-config.js');
const te = require('../../lib/xorizn/xorizn-error.js');

const pluginConfig = {
    name: "animeapaini",
    alias: ["whatanime", "animesearch", "sauceanime", "searchanime", "anime-checker", "animechecker", "anii", "wht", "nmsr", "sau", "seae", "nmch", "anir"],
    category: "search",
    description: "Identifikasi judul anime dari gambar/screenshot",
    usage: ".animeapaini (reply gambar)",
    example: ".animeapaini",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 15,
    energi: 1,
    isEnabled: true,
};

async function handler(m, { sock }) {
    const isImage = (m.isMedia && m.mtype === 'imageMessage') || (m.quoted && m.quoted.mtype === 'imageMessage');

    if (!isImage) {
        let help = `🔍 *ANIME APA INI?*\n\n`
        help += `Fitur cerdas untuk mengetahui judul anime hanya dari sebuah screenshot atau potongan gambar!\n\n`
        help += `*Cara Penggunaan:*\n`
        help += `- Kirim gambar adegan anime dengan caption *${m.prefix}animeapaini*\n`
        help += `- Atau balas (reply) gambar adegan anime dengan perintah *${m.prefix}animeapaini*\n\n`
        help += `⚠️ *Catatan:* Video tidak didukung, hanya gambar/screenshot saja ya!`
        return m.reply(help);
    }

    await m.react?.("🕕");

    try {
        let buffer;
        if (m.quoted && m.quoted.isMedia) {
            buffer = await m.quoted.download();
        } else if (m.isMedia) {
            buffer = await m.download();
        }

        if (!buffer) {
            await m.react?.("❌");
            return m.reply(`Maaf, sistem gagal mengunduh gambar yang kamu berikan. Silakan coba kirim ulang gambarnya!`);
        }

        const form = new FormData();
        form.append("image", buffer, { filename: "image.jpg", contentType: "image/jpeg" });

        const response = await axios.post("https://my.izuka-api.xyz/api/anime/anime-checker", form, {
            headers: form.getHeaders(),
            timeout: 60000
        });

        const data = response.data;
        if (!data || !data.status || !data.result || !data.result.full_matches) {
            await m.react?.("❌");
            return m.reply(`Maaf, judul anime tidak ditemukan. Coba dengan screenshot adegan yang lebih jelas atau karakter yang lebih spesifik.`);
        }

        await m.react?.("✅");

        const resObj = data.result;
        const match = resObj.full_matches[0];

        const similarityRaw = resObj.similarity ? parseFloat(resObj.similarity) : (match.similarity * 100);
        const similarity = isNaN(similarityRaw) ? resObj.similarity : similarityRaw.toFixed(2);

        let txt = `🔍 *ANIME DITEMUKAN!*\n\n`;
        txt += `🎬 *Judul Romaji:* ${resObj.title_romaji || match.anilist.title.romaji}\n`;
        txt += `🇯🇵 *Judul Asli:* ${resObj.title_native || match.anilist.title.native}\n`;
        txt += `📺 *Episode:* ${resObj.episode || match.episode}\n`;
        txt += `📊 *Kemiripan:* ${similarity}%\n`;
        txt += `🔞 *Dewasa (18+):* ${resObj.is_adult ? 'Ya' : 'Tidak'}\n\n`;
        txt += `🔗 *Detail Anilist:*\n${match.anilist.siteUrl || `https://anilist.co/anime/${match.anilist.id}`}`;

        if (!resObj.is_adult && (resObj.image_preview || match.image)) {
            await sock.sendMessage(m.chat, { image: { url: resObj.image_preview || match.image }, caption: txt }, { quoted: m });
        } else {
            // Hasil 18+ tidak dikirim gambar preview-nya (tampilkan teks saja).
            await m.reply(txt + (resObj.is_adult ? '\n\n_(Preview gambar disembunyikan: konten 18+)_' : ''));
        }

    } catch (error) {
        console.error("[ANIMECHECKER Plugin Error]", error);
        await m.react?.("☢");
        m.reply(te(m.prefix, m.command, m.pushName));
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
