// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/search/mltour.js -> plugins/search/mltour.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const axios = require('axios');
const cheerio = require('cheerio');

// [Stage 12 Batch E] Dipulihkan dari sumber: handler memanggil
// latestTourMobileLegends(); pemotongan sebelumnya keliru ikut menghapusnya.
// Yang dibuang hanya mesin auto-broadcast (save/load JSON + setInterval).
async function latestTourMobileLegends() {
    try {
        const { data } = await axios.get('https://infotourney.com/tournament/mobile-legends');
        const $ = cheerio.load(data);
        const tournaments = [];

        $('.items-row .item').each((index, element) => {
            const title = $(element).find('h2 a').text();
            const url = "https://infotourney.com" + $(element).find('h2 a').attr('href');
            const image = "https://infotourney.com" + $(element).find('img').attr('src');
            const startDate = $(element).find('.published time').attr('datetime');
            const startDateText = $(element).find('.published').text().trim();
            const registrationEndDateText = $(element).find('p').last().text().trim();
            const description = $(element).find('p').eq(1).text().trim();

            const tags = [];
            $(element).find('.tags a').each((i, tagElement) => {
                tags.push($(tagElement).text());
            });

            tournaments.push({
                title,
                url,
                image,
                startDate,
                startDateText,
                registrationEndDateText,
                description,
                tags
            });
        });

        return tournaments;
    } catch (error) {
        return error.message;
    }
}

// Handler untuk command manual
const pluginConfig = {
  name: "mltour",
  alias: [],
  category: "search",
  description: "",
  usage: "",
  example: "",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

const handler = async (m, { conn }) => {
    const tournaments = await latestTourMobileLegends();
    if (typeof tournaments === 'string') {
        return m.reply(tournaments); // Jika terjadi error, kirim pesan error
    }

    // Batasi jumlah turnamen yang dikirim (min 5, max 10)
    const maxTournaments = 10;
    const minTournaments = 5;
    const slicedTournaments = tournaments.slice(0, Math.max(minTournaments, Math.min(maxTournaments, tournaments.length)));

    let message = '📢 *Daftar Turnamen Mobile Legends Terbaru* 📢\n\n';
    slicedTournaments.forEach((tournament, index) => {
        message += `*${index + 1}. ${tournament.title}*\n`;
        message += `📅 Mulai: ${tournament.startDateText}\n`;
        message += `⏳ Pendaftaran Berakhir: ${tournament.registrationEndDateText}\n`;
        message += `🔗 Link: ${tournament.url}\n`;
        message += `📝 Deskripsi: ${tournament.description}\n`;
        message += `🏷️ Tags: ${tournament.tags.join(', ')}\n\n`;
    });

    // Kirim gambar beserta pesan
    const imageUrl = 'https://telegra.ph/file/67eb0104002c519ac4d7a-51daf0d7d73df6cff1.jpg';
    await conn.sendMessage(m.chat, { 
        image: { url: imageUrl }, 
        caption: message 
    }, { quoted: m });
};

module.exports = wrapRichbot(pluginConfig, handler);
