// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/poke.js -> plugins/roleplay/poke.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { executeRpAction } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "poke",
  alias: ['colek'],
  category: "roleplay",
  description: "Aksi roleplay colek dengan animasi anime",
  usage: ".poke @user",
  example: ".poke @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "poke",
    emoji: "👉",
    label: "Colek",
    needTarget: true,
    affectionDelta: 4,
    templateTarget: '{sender} mencolek pipi {target} dengan jahil! 👉✨',
    templateSelf: '{sender} mencolek angin.',
  });
}
module.exports = wrapRichbot(pluginConfig, handler)