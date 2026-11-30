// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/pat.js -> plugins/roleplay/pat.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { executeRpAction } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "elus",  // [Stage 14 coord] pat dipangkas — milik random/hug.js lokal
  alias: [],
  category: "roleplay",
  description: "Aksi roleplay elus kepala dengan animasi anime",
  usage: ".elus @user",
  example: ".elus @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "pat",
    emoji: "🥰",
    label: "Elus Kepala",
    needTarget: true,
    affectionDelta: 6,
    templateTarget: '{sender} mengelus lembut kepala {target}. Good job! 🥰',
    templateSelf: '{sender} menepuk kepalanya sendiri.',
  });
}
module.exports = wrapRichbot(pluginConfig, handler)