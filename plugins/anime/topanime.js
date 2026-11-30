// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/anime/topanime.js -> plugins/anime/topanime.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch D 2026-11-29] topanime — xorizn nimbus plugins/anime/topanime.js; m.react tak ada di target -> helper via raw sock; sock diambil dari conn (ctx dispatcher tak menyediakan sock); my.izuka-api.xyz/api/anime/top-anime HTTP 200 dari VPS.
const axios = require('axios');

const pluginConfig = {
  name: "topanime",
  alias: ["top-anime", "waifutop", "tpn", "tpnm", "waif"],
  category: "anime",
  description: "Melihat daftar karakter anime / waifu terpopuler",
  usage: ".topanime",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { conn }) {
  const sock = conn.sock || conn
  const react = async (emoji) => {
    try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  await react("🕕");
  
  try {
    const response = await axios.get("https://my.izuka-api.xyz/api/anime/top-anime");
    const data = response.data;
    
    if (!data.status || !data.result || !data.result.result) {
      await react("❌");
      return m.reply(`Maaf, sistem gagal mengambil daftar Top Anime.`);
    }

    const list = data.result.result;
    
    let txt = `🏆 *TOP ANIME CHARACTERS (WAIFU LIST)* 🏆\n\n`;
    txt += `Berikut adalah daftar karakter terpopuler dan paling dicintai saat ini:\n\n`;
    
    const maxItems = Math.min(list.length, 10);
    
    for (let i = 0; i < maxItems; i++) {
      const char = list[i];
      txt += `*${char.rank} - ${char.name}*\n`;
      txt += `- *Jepang:* ${char.japanese}\n`;
      txt += `- *Anime:* ${char.anime}\n`;
      txt += `- *Favorit:* ${char.favorites} | *Votes:* ${char.votes}\n\n`;
    }
    
    txt += `_Menampilkan ${maxItems} karakter teratas._`;
    
    await react("✅");
    
    if (list.length > 0 && list[0].image) {
      await sock.sendMessage(m.chat, { image: { url: list[0].image }, caption: txt }, { quoted: m });
    } else {
      await m.reply(txt);
    }
    
  } catch (error) {
    console.error("[TOPANIME Plugin Error]", error);
    await react("❌");
    m.reply(`Maaf, terjadi kesalahan saat menghubungi server. Silakan coba lagi.`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
