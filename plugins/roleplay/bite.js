// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/bite.js -> plugins/roleplay/bite.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { executeRpAction } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "bite",
  alias: ['gigit'],
  category: "roleplay",
  description: "Aksi roleplay gigit dengan animasi anime",
  usage: ".bite @user",
  example: ".bite @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "bite",
    emoji: "🦷",
    label: "Gigit",
    needTarget: true,
    affectionDelta: 3,
    templateTarget: '{sender} menggigit gemas lengan {target}! *Chomp!* 🦷',
    templateSelf: '{sender} menggigit jarinya sendiri.',
  });
}
module.exports = wrapRichbot(pluginConfig, handler)