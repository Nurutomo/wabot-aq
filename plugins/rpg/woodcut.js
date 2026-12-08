// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/rpg/woodcut.js -> plugins/rpg/woodcut.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/rpg/woodcut.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const { addExpWithLevelCheck } = require('../../lib/xorizn/xorizn-level.js');

const pluginConfig = {
  name: "woodcut",
  // [Audit bentrok 2026-12-04] "nebang" milik plugins/rpg/rpg-nebang.js.
  alias: ["chop", "kayu", "woo"],
  category: "rpg",
  description: "Menebang pohon untuk mendapatkan kayu",
  usage: ".woodcut",
  example: ".woodcut",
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

  const staminaCost = 15;
  user.rpg.stamina = user.rpg.stamina || 100;

  if (user.rpg.stamina < staminaCost) {
    return m.reply(`Tangan kamu udah lecet kak megang kapak terus! 🥵🪓\n\nNebang butuh *${staminaCost} Stamina*, kamu cuma punya *${user.rpg.stamina}*. Istirahat kek! 🛌💤`);
  }

  user.rpg.stamina -= staminaCost;

  await m.reply("Ctak! Ctak! Tumbangg! 🪓🌳\nMenebang pohon besar dengan sekuat tenaga...");
  await new Promise((r) => setTimeout(r, 3000));

  const drops = [
    { item: "wood", chance: 70, name: "🪵 Kayu", min: 2, max: 5 },
    { item: "stick", chance: 50, name: "🥢 Ranting", min: 1, max: 3 },
    { item: "apple", chance: 20, name: "🍎 Apel", min: 1, max: 2 },
    { item: "rubber", chance: 10, name: "⚫ Karet", min: 1, max: 1 },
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
    user.inventory["wood"] = (user.inventory["wood"] || 0) + 1;
    results.push({ name: "🪵 Kayu", qty: 1 });
  }

  const expGain = Math.floor(Math.random() * 200) + 50;
  const levelResult = await addExpWithLevelCheck(sock, m, db, user, expGain);

  db.save();


  let txt = `POHONNYA TUMBANG! 🪓✨\n\n`;
  txt += `Kamu mungutin barang-barang ini:\n`;
  for (const r of results) {
    txt += `• ${r.name}: *+${r.qty}*\n`;
  }
  txt += `\n📈 EXP: *+${expGain}*\n`;
  txt += `⚡ Stamina: *-${staminaCost}*\n\n`;
  txt += `Awas encok kak, kalau capek istirahat (\`.heal\`) ya! 🥵🍃`;

  await m.reply(txt);
}

module.exports = wrapRichbot(pluginConfig, handler);
