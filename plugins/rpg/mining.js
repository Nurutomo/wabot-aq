// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/rpg/mining.js -> plugins/rpg/mining.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/rpg/mining.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const { addExpWithLevelCheck } = require('../../lib/xorizn/xorizn-level.js');

const pluginConfig = {
  name: "mining",
  alias: ["mine", "tambang", "tmbn"],
  category: "rpg",
  description: "Menambang untuk mendapatkan ores dan gems",
  usage: ".mining",
  example: ".mining",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 60,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const db = getDatabase();
  const user = db.getUser(m.sender);

  if (!user.rpg) user.rpg = {};
  if (!user.inventory) user.inventory = {};

  const staminaCost = 20;
  user.rpg.stamina = user.rpg.stamina || 100;

  if (user.rpg.stamina < staminaCost) {
    return m.reply(`Aduh kak, badan kamu udah remuk duluan! 🥵\n\nNambang batu tuh berat, butuh *${staminaCost} Stamina*. Stamina kamu sisa *${user.rpg.stamina}* doang. Istirahat gih! 🛌💤`);
  }

  user.rpg.stamina -= staminaCost;

  await m.reply("Trangg! Tranggg! ⛏️💎\nMemecah batu keras di kedalaman gua...");
  await new Promise((r) => setTimeout(r, 3000));

  const drops = [
    { item: "rock", chance: 80, name: "🪨 Batu", min: 2, max: 5 },
    { item: "coal", chance: 50, name: "⚫ Batubara", min: 1, max: 3 },
    { item: "iron", chance: 30, name: "⛓️ Besi", min: 1, max: 2 },
    { item: "gold", chance: 15, name: "🥇 Emas", min: 1, max: 1 },
    { item: "diamond", chance: 5, name: "💠 Berlian", min: 1, max: 1 },
    { item: "emerald", chance: 2, name: "💚 Emerald", min: 1, max: 1 },
  ];

  let results = [];
  for (const drop of drops) {
    if (Math.random() * 100 <= drop.chance) {
      const qty = Math.floor(Math.random() * (drop.max - drop.min + 1)) + drop.min;
      user.inventory[drop.item] = (user.inventory[drop.item] || 0) + qty;
      results.push({ name: drop.name, qty });
    }
  }

  if (results.length === 0) {
    user.inventory["rock"] = (user.inventory["rock"] || 0) + 1;
    results.push({ name: "🪨 Batu", qty: 1 });
  }

  const expGain = Math.floor(Math.random() * 500) + 100;
  const levelResult = await addExpWithLevelCheck(sock, m, db, user, expGain);

  db.save();


  let txt = `CROOT! BATUNYA PECAH KAK! ⛏️✨\n\n`;
  txt += `Kamu berhasil dapetin material ini:\n`;
  for (const r of results) {
    txt += `• ${r.name}: *+${r.qty}*\n`;
  }
  txt += `\n📈 EXP: *+${expGain}*\n`;
  txt += `⚡ Stamina: *-${staminaCost}*\n\n`;
  txt += `Simpen baik-baik ya kak, nanti bisa dicraft atau dijual! 💎💰`;

  await m.reply(txt);
}

module.exports = wrapRichbot(pluginConfig, handler);
