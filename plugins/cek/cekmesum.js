// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/cek/cekmesum.js -> plugins/cek/cekmesum.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch A 2026-11-29] adapter ESM dari xorizn-bot src/engine/nimbus/plugins/cek/cekmesum.js; m.reply 2-arg -> 3-arg (m.reply target: text, chatId, options).
const pluginConfig = {
  name: "cekmesum",
  alias: ["mesum"],
  category: "cek",
  description: "Cek seberapa mesum kamu",
  usage: ".cekmesum <nama>",
  example: ".cekmesum Budi",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

async function handler(m) {
  const percent = Math.floor(Math.random() * 101);
  const mentioned = m.mentionedJid[0] || m.sender;

  let desc = "";
  if (percent >= 90) {
    desc = "MESUM AKUT! Tobat mas! 😳🔞";
  } else if (percent >= 70) {
    desc = "Mesum banget! 👀";
  } else if (percent >= 50) {
    desc = "Lumayan mesum 😏";
  } else if (percent >= 30) {
    desc = "Sedikit mesum 🙈";
  } else {
    desc = "Polos dan suci! 😇";
  }

  let txt =
    mentioned === m.sender
      ? `Hai @${mentioned.split("@")[0]}
    
Tingkat kemesuman kamu *${percent}%*
\`\`\`${desc}\`\`\``
      : `Kamu ingin ngecek tingkat kemesuman @${mentioned.split("@")[0]} yak? 
    
Tingkat kemesuman dia sebesar *${percent}%*
\`\`\`${desc}\`\`\``;

  await m.reply(txt, m.chat, { mentions: [mentioned] });
}

module.exports = wrapRichbot(pluginConfig, handler);
