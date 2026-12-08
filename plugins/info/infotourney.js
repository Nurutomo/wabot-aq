// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/info/infotourney.js -> plugins/info/infotourney.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adapted for wabot-aq — Stage 15 Batch C (2026-11-29). Source: xorizn-bot (ISC).
const axios = require('axios');
const cheerio = require('cheerio');
const moment = require('moment-timezone');
const pluginConfig = {
  name: "infotourney",
  alias: ["tourney", "turnamen", "mltourney", "nft", "tour", "turn", "mlt"],
  category: "info",
  description: "Info turnamen Mobile Legends terbaru",
  usage: ".infotourney",
  example: ".infotourney",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 1,
  isEnabled: true,
};

async function getInfoTourney() {
  const url = "https://infotourney.com/tournament/mobile-legends";
  const { data } = await axios.get(url);
  const $ = cheerio.load(data);
  const tournaments = [];

  $(".items-row .item").each((_, element) => {
    const item = $(element);

    const title = item.find('h2[itemprop="name"] a').text().trim();
    const link = item.find('h2[itemprop="name"] a').attr("href");
    const image = item.find("p img").attr("src");
    let datePublished = item
      .find('time[itemprop="datePublished"]')
      .attr("datetime");

    if (datePublished) {
      datePublished = moment(datePublished)
        .tz("Asia/Jakarta")
        .format("DD/MM/YYYY HH:mm");
    }

    const descriptionHtml =
      item.find('p[style="text-align: center;"]').html() || "";
    const [rawDescription, rawInfo] = descriptionHtml
      .split("<br>")
      .map((text) => text.trim());

    const description = rawDescription
      ? rawDescription.replace(/&nbsp;/g, " ")
      : "";
    const info = rawInfo ? rawInfo.replace(/&nbsp;/g, " ") : "";

    tournaments.push({
      title,
      imageUrl: new URL(image, url).href,
      datePublished,
      description,
      info,
      url: new URL(link, url).href,
    });
  });

  return tournaments.slice(0, 5);
}

async function handler(m, { sock }) {
  await m.react?.("🕕");

  try {
    const tournaments = await getInfoTourney();

    if (!tournaments || tournaments.length === 0) {
      await m.react?.("❌");
      return m.reply("❌ Tidak ada turnamen yang ditemukan");
    }

    const saluranId = null;
    const saluranName = 'wabot-aq';

    let text = `🏆 *ɪɴꜰᴏ ᴛᴜʀɴᴀᴍᴇɴ ᴍᴏʙɪʟᴇ ʟᴇɢᴇɴᴅs*\n\n`;
    text += `> 5 Turnamen Terbaru\n\n`;

    for (let i = 0; i < tournaments.length; i++) {
      const t = tournaments[i];
      text += `${i + 1}. *${t.title}*\n`;
      text += `📅 ${t.datePublished || "N/A"}\n`;
      if (t.description) text += `📝 ${t.description}\n`;
      if (t.info) text += `⚠️ ${t.info}\n`;
      text += `🔗 ${t.url}\n\n`;
    }

    const firstImage = tournaments[0]?.imageUrl;

    if (firstImage) {
      await sock.sendMessage(m.chat, { image: { url: firstImage }, caption: text }, { quoted: m });
    } else {
      await m.reply(text);
    }

    await m.react?.("✅");
  } catch (error) {
    await m.react?.("☢");
    m.reply('❌ Gagal mengambil info turnamen. Coba lagi nanti.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
