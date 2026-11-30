// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/game/genshinprofile.js -> plugins/game/genshinprofile.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/game/genshinprofile.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.


const axios = require('axios');

const headers = {
  "Content-Type": "application/json; charset=UTF-8",
  "Origin": "https://enka.network",
  "Referer": "https://enka.network/",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.5993.89 Safari/537.36",
};

const pluginConfig = {
  name: "genshinprofile",
  alias: ['gee'],
  category: "game",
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

const handler = async (m, { conn, args }) => {
  if (!args[0]) {
    return m.reply('Harap masukkan UID Genshin Impact yang valid!');
  }

  const text = args[0];

  try {
    m.reply('Wait...');
    
    let res = await axios.get(`https://enka.network/api/uid/${text.trim()}`, { headers });
    const player = res.data.playerInfo;
    const screenshot = `https://mini.s-shot.ru/990x810/PNG/975/Z100/?https://enka.network/u/${res.data.uid}/`;

    const caption = `
*====== \`[Genshin Profile Info]\` ======*
- Nickname: ${player.nickname}
- Level: ${player.level}
- World Level: ${player.worldLevel}
- Achievement: ${player.finishAchievementNum}
- Card ID: ${player.nameCardId}
- Spiral Abyss: ${player.towerFloorIndex} - ${player.towerLevelIndex}

- Detail: https://enka.network/u/${res.data.uid}
- UID: ${res.data.uid}
    `.trim();
    
    await conn.sendMessage(
      m.chat,
      { image: { url: screenshot }, caption },
      { quoted: m }
    );
  } catch (error) {
    console.error(`Error: ${error.message}`);
    m.reply(`Terjadi kesalahan: ${error.message}`);
  }
};

module.exports = wrapRichbot(pluginConfig, handler);
