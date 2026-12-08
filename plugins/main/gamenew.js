// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/main/gamenew.js -> plugins/main/gamenew.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/main/gamenew.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: menu dipangkas ke game yang BENAR-BENAR ada di target (.chess,
// .dino, .plane); .mbim dan .ttc TIDAK ADA di target (cek segar target-commands)
// jadi dihapus dari menu supaya tidak jadi tautan mati; branding -> wabot-aq.
const pluginConfig = {
  name: 'gamenew',
  alias: ['newgame', 'youhugame', 'gmn', 'nwg', 'youh'],
  category: 'main',
  description: 'Menu game wabot-aq',
  usage: '.gamenew',
  example: '.gamenew',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m) {
  const p = m.prefix || '.';
  return m.reply(`╭─「 🎮 GAME CENTER 」
│
│  01  ♟️  Chess
│      └─ ${p}chess
│
│  02  🦖  Dino
│      └─ ${p}dino
│
│  03  🚀  Plane
│      └─ ${p}plane
│
╰─「 wabot-aq GAMES 」`);
}

module.exports = wrapRichbot(pluginConfig, handler);
