// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/rpg/training.js -> plugins/rpg/training.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/rpg/training.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const { addExpWithLevelCheck } = require('../../lib/xorizn/xorizn-level.js');
const pluginConfig = {
  name: "training",
  alias: ["train", "latihan", "workout", "trai", "lati", "wrkt"],
  category: "rpg",
  description: "Latihan untuk meningkatkan stats",
  usage: ".training <attack/defense/health>",
  example: ".training attack",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 180,
  energi: 1,
  isEnabled: true,
};

const TRAINING_TYPES = {
  attack: { name: "⚔️ Attack Training", stat: "attack", bonus: [1, 3], exp: 80, staminaCost: 20 },
  defense: { name: "🛡️ Defense Training", stat: "defense", bonus: [1, 2], exp: 70, staminaCost: 15 },
  health: { name: "❤️ Health Training", stat: "health", bonus: [5, 15], exp: 90, staminaCost: 25 },
  speed: { name: "💨 Speed Training", stat: "speed", bonus: [1, 2], exp: 75, staminaCost: 18 },
  luck: { name: "🍀 Luck Training", stat: "luck", bonus: [1, 2], exp: 85, staminaCost: 22 },
};

async function handler(m, { sock }) {
  const db = getDatabase();
  const user = db.getUser(m.sender);

  if (!user.rpg) user.rpg = {};

  const args = m.args || [];
  const trainType = args[0]?.toLowerCase();

  if (!trainType) {
    let txt = `🏋️ *ᴛʀᴀɪɴɪɴɢ sʏsᴛᴇᴍ*\n\n`;
    txt += `> Latihan untuk meningkatkan stats!\n\n`;
    txt += `*📊 *sᴛᴀᴛs ᴋᴀᴍᴜ:*
\n`;
    txt += `> ⚔️ Attack: *${user.rpg.attack || 10}*\n`;
    txt += `> 🛡️ Defense: *${user.rpg.defense || 5}*\n`;
    txt += `> ❤️ Health: *${user.rpg.health || 100}*\n`;
    txt += `> 💨 Speed: *${user.rpg.speed || 10}*\n`;
    txt += `> 🍀 Luck: *${user.rpg.luck || 5}*\n`;
    txt += `> ⚡ Stamina: *${user.rpg.stamina ?? 100}*\n`;
    txt += `\n\n`;
    txt += `*🏋️ *ᴛʀᴀɪɴɪɴɢ:*
\n`;
    for (const [key, train] of Object.entries(TRAINING_TYPES)) {
      txt += `> ${train.name}\n`;
      txt += `> ⚡ Stamina: ${train.staminaCost}\n`;
      txt += `> → \`${m.prefix}training ${key}\`\n> \n`;
    }
    txt += ``;
    return m.reply(txt);
  }

  const training = TRAINING_TYPES[trainType];
  if (!training) {
    return m.reply(`❌ Training tidak ditemukan!\n\n> Ketik \`${m.prefix}training\` untuk melihat daftar.`);
  }

  user.rpg.stamina = user.rpg.stamina ?? 100;

  if (user.rpg.stamina < training.staminaCost) {
    return m.reply(`⚡ *sᴛᴀᴍɪɴᴀ ᴋᴜʀᴀɴɢ*\n\n` + `> Butuh: ${training.staminaCost}\n` + `> Punya: ${user.rpg.stamina}\n\n` + `💡 Gunakan \`${m.prefix}rest\` atau makan makanan`);
  }

  user.rpg.stamina -= training.staminaCost;

  await m.reply(`🏋️ *ʟᴀᴛɪʜᴀɴ ${training.name.toUpperCase()}...*`);
  await new Promise((r) => setTimeout(r, 2500));

  const statBonus = Math.floor(Math.random() * (training.bonus[1] - training.bonus[0] + 1)) + training.bonus[0];
  const currentStat = user.rpg[training.stat] || (training.stat === "health" ? 100 : training.stat === "attack" ? 10 : 5);
  user.rpg[training.stat] = currentStat + statBonus;

  await addExpWithLevelCheck(sock, m, db, user, training.exp);
  db.save();

  return m.reply(
    `💪 *ᴛʀᴀɪɴɪɴɢ sᴇʟᴇsᴀɪ!*\n\n` +
      `*📊 *ʀᴇsᴜʟᴛ:*
\n` +
      `> 🏋️ Training: *${training.name}*\n` +
      `> 📈 ${training.stat}: *${currentStat} → ${currentStat + statBonus}* (+${statBonus})\n` +
      `> ⚡ Stamina: *-${training.staminaCost}*\n` +
      `> ✨ EXP: *+${training.exp}*\n` +
      ``,
  );
}

module.exports = wrapRichbot(pluginConfig, handler);
