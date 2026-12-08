// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/rpg/steal.js -> plugins/rpg/steal.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/rpg/steal.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const { addExpWithLevelCheck } = require('../../lib/xorizn/xorizn-level.js');

const pluginConfig = {
  name: "steal",
  alias: ["mencuri", "curi", "menc"],
  category: "rpg",
  description: "Mencuri dari NPC untuk gold",
  usage: ".steal",
  example: ".steal",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 300,
  energi: 2,
  isEnabled: true,
};

const TARGETS = [
  { name: "👨‍🌾 Petani Lengah", difficulty: 1, minGold: 50, maxGold: 150, catchChance: 10 },
  { name: "👨‍💼 Pedagang Keliling", difficulty: 2, minGold: 100, maxGold: 300, catchChance: 20 },
  { name: "🧙‍♂️ Penyihir Tua", difficulty: 3, minGold: 200, maxGold: 500, catchChance: 30 },
  { name: "⚔️ Ksatria Kerajaan", difficulty: 4, minGold: 300, maxGold: 800, catchChance: 40 },
  { name: "👑 Bangsawan Sombong", difficulty: 5, minGold: 500, maxGold: 1500, catchChance: 50 },
  { name: "🏰 Raja Tiran", difficulty: 6, minGold: 1000, maxGold: 3000, catchChance: 60 },
];

async function handler(m, { sock }) {
  const db = getDatabase();
  const user = db.getUser(m.sender);

  if (!user.rpg) user.rpg = {};
  if (!user.inventory) user.inventory = {};

  const staminaCost = 15;
  user.rpg.stamina = user.rpg.stamina ?? 100;

  if (user.rpg.stamina < staminaCost) {
    return m.reply(`Hadeh... mau jadi pencuri kok loyo? 😴\nButuh *${staminaCost} Stamina* buat nyusup, lu cuma punya *${user.rpg.stamina}*. Istirahat gih!`);
  }

  user.rpg.stamina -= staminaCost;

  const userLevel = user.level || 1;
  const availableTargets = TARGETS.filter((t) => userLevel >= t.difficulty * 3);

  if (availableTargets.length === 0) {
    db.save();
    return m.reply(`Level lu masih bocil (Level ${userLevel}). Target paling rendahan aja minimal butuh *Level 3* biar lu nggak mati konyol! 😂`);
  }

  const target = availableTargets[Math.floor(Math.random() * availableTargets.length)];

  await m.reply(`*Ngendap-ngendap...* Memanjat tembok rumah *${target.name}*... 🥷⚔️`);
  await new Promise((r) => setTimeout(r, 2500));

  const luckBonus = (user.rpg.luck || 5) * 2;
  const adjustedCatchChance = Math.max(5, target.catchChance - luckBonus);
  const isCaught = Math.random() * 100 < adjustedCatchChance;

  if (isCaught) {
    const goldLoss = Math.floor((user.koin || 0) * 0.1);
    const healthLoss = 10 + target.difficulty * 5;

    user.koin = Math.max(0, (user.koin || 0) - goldLoss);
    user.rpg.health = Math.max(1, (user.rpg.health || 100) - healthLoss);

    db.save();

    return m.reply(
      `SIAAALLLL!! KESANDUNG POT BUNGA!! 💥🚨\n\n` +
        `Si *${target.name}* langsung kebangun dan mukulin lu abis-abisan!\n\n` +
        `*Kerugian:* \n` +
        `💸 Duit berceceran: *-Rp ${goldLoss.toLocaleString()}*\n` +
        `❤️ Kena Pukul: *-${healthLoss} HP*\n` +
        `⚡ Stamina Buat Kabur: *-${staminaCost}*\n\n` +
        `*Tips:* Banyakin stat *Luck* biar langkah kaki lu nggak bersuara bro!`
    );
  }

  const goldStolen = Math.floor(Math.random() * (target.maxGold - target.minGold)) + target.minGold;
  const expReward = 50 + target.difficulty * 30;

  user.koin = (user.koin || 0) + goldStolen;
  await addExpWithLevelCheck(sock, m, db, user, expReward);

  const bonusItem = Math.random() > 0.7;
  let bonusText = "";
  if (bonusItem) {
    const items = ["potion", "key", "gem", "ring"];
    const item = items[Math.floor(Math.random() * items.length)];
    user.inventory[item] = (user.inventory[item] || 0) + 1;
    bonusText = `\n📦 Bonus Jarahan: *${item} x1*`;
  }

  db.save();

  return m.reply(
    `NINJA STRIKE BERHASIL! 🥷✨\n\n` +
      `Lu berhasil ngejarah rumah *${target.name}* tanpa ketahuan sama sekali!\n\n` +
      `*Hasil Jarahan:* \n` +
      `💵 Emas Batangan: *+Rp ${goldStolen.toLocaleString()}*\n` +
      `✨ EXP Menyusup: *+${expReward}*` +
      `${bonusText}\n` +
      `⚡ Stamina: *-${staminaCost}*`
  );
}

module.exports = wrapRichbot(pluginConfig, handler);
