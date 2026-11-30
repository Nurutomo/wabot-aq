// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/info/harilibur.js -> plugins/info/harilibur.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch D 2026-11-29] harilibur — xorizn nimbus plugins/info/harilibur.js; m.react -> m.react?.().
const axios = require('axios');
const te = require('../../lib/xorizn/xorizn-error.js');

const pluginConfig = {
  name: "harilibur",
  alias: ["libur", "harinasional", "hrl", "harl"],
  category: "info",
  description: "Menampilkan informasi hari libur dan hari nasional mendatang",
  usage: ".harilibur",
  example: ".harilibur",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock }) {
  await m.react?.("🕕");

  try {
    const res = await axios.get("https://api.nexray.eu.cc/information/hari-libur", {
      timeout: 30000,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
      }
    });

    const data = res.data;
    if (!data.status || !data.result) {
      await m.react?.("❌");
      return m.reply("⚠️ Gagal mengambil informasi hari libur saat ini.");
    }

    const r = data.result;
    let caption = `📅 *HARI LIBUR & NASIONAL MENDATANG* 📅\n\n`;

    if (r.mendatang.hari_libur && r.mendatang.hari_libur.length > 0) {
      caption += `*Hari Libur Mendatang*\n`;
      r.mendatang.hari_libur.slice(0, 5).forEach(item => {
        caption += `- ${item.date}: ${item.event} (${item.daysUntil} hari lagi)\n`;
      });
      caption += `\n`;
    }

    if (r.mendatang.event_nasional && r.mendatang.event_nasional.length > 0) {
      caption += `*Hari Nasional Mendatang*\n`;
      r.mendatang.event_nasional.slice(0, 5).forEach(item => {
        caption += `- ${item.date}: ${item.event} (${item.daysUntil} hari lagi)\n`;
      });
    }

    await m.reply(caption.trim());
    await m.react?.("✅");

  } catch (error) {
    console.error("[Hari Libur]", error.message);
    await m.react?.("☢");
    m.reply("😔 Terjadi kesalahan saat mengambil data hari libur.");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
