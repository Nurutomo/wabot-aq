// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rpg/rpg-nguli.js -> plugins/rpg/rpg-nguli.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { ElysiaRuntime } = require('../../lib/rich-bridge')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "nguli",
    alias: ["kuli", "kerja-kuli", "kk"],
    category: "rpg",
    description: "Fitur RPG nguli",
    usage: ".nguli",
    example: ".nguli",
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    isRegistered: true,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m) {
      const user = global.db.data.users[m.sender]
      // [Batch D Stage 10] lastnguli tidak ada di skema target -> inisialisasi 0 (tanpa ini klaim pertama tidak pernah lolos).
      if (!Number.isFinite(user.lastnguli)) user.lastnguli = 0
      if (new Date() - user.lastnguli > 86400000) {
          user.limit += 10;
          m.reply('_Selamat Kamu Mendapatkan +10 Limit_');
          user.lastnguli = Date.now();
      } else m.reply('Kamu Sudah Mengklaim Upah Nguli Hari Ini');
  };
module.exports = wrapRichbot(pluginConfig, handler)