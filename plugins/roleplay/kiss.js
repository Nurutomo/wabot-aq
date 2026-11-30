// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/kiss.js -> plugins/roleplay/kiss.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { executeRpAction } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "kiss",
  alias: ['cium'],
  category: "roleplay",
  description: "Aksi roleplay cium dengan animasi anime",
  usage: ".kiss @user",
  example: ".kiss @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "kiss",
    emoji: "💋",
    label: "Cium",
    needTarget: true,
    affectionDelta: 10,
    templateTarget: '{sender} memberikan kecupan manis kepada {target}! 💋',
    templateSelf: '{sender} mengirim flying kiss ke udara!',
  });
}
module.exports = wrapRichbot(pluginConfig, handler)