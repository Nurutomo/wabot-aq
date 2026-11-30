// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/info/gagwatch.js -> plugins/info/gagwatch.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const axios = require('axios');

const pluginConfig = {
  name: "gag2watch",
  alias: ["gag2-watch", "gg2", "gw"],
  category: "info",
  description: "Cek informasi stok GAG2 Watch",
  usage: ".gag2-watch",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m) {

  try {
    const response = await axios.get("https://my.izuka-api.xyz/api/tools/gag2-watch?watchItems=Seed");
    const data = response.data;

    if (!data.status || !data.data || !data.data.stock) {
      return m.reply(`Maaf, data GAG2 tidak ditemukan atau sistem sedang bermasalah.`);
    }

    const stock = data.data.stock;
    const weather = stock.weather;

    let txt = `🌱 *GAG2 STOCK MONITOR*\n\n`;
    txt += `*STATUS:* ${stock.message || '-'}\n`;
    txt += `*RESTOCK IN:* ${stock.restockInLabel || '-'}\n\n`;

    if (weather && weather.active) {
      txt += `⛅ *WEATHER:* ${weather.type.toUpperCase()}\n`;
      if (weather.effects && weather.effects.length > 0) {
        txt += `_Efek:_ ${weather.effects[0]}\n`;
      }
      txt += `\n`;
    }

    txt += `*SEEDS:*\n`;
    stock.seeds.forEach(s => {
      txt += `- ${s.name}: ${s.quantity}\n`;
    });
    txt += `\n`;

    txt += `*GEAR:*\n`;
    stock.gear.forEach(g => {
      txt += `- ${g.name}: ${g.quantity}\n`;
    });
    txt += `\n`;

    txt += `*CRATES:*\n`;
    stock.crates.forEach(c => {
      txt += `- ${c.name}: ${c.quantity}\n`;
    });

    await m.reply(txt);
  } catch (error) {
    console.error("[GAG-WATCH Plugin Error]", error);
    m.reply(`Terjadi kesalahan saat mengambil data GAG. Coba lagi nanti.`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
