// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/hug.js -> plugins/roleplay/hug.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { executeRpAction } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "peluk",  // [Stage 14 coord] hug dipangkas — milik random/hug.js lokal
  alias: [],
  category: "roleplay",
  description: "Aksi roleplay peluk dengan animasi anime",
  usage: ".peluk @user",
  example: ".peluk @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "hug",
    emoji: "🤗",
    label: "Peluk",
    needTarget: true,
    affectionDelta: 8,
    templateTarget: '{sender} memeluk erat {target} dengan penuh kehangatan! 🤗',
    templateSelf: '{sender} memeluk dirinya sendiri sambil tersenyum.',
  });
}
module.exports = wrapRichbot(pluginConfig, handler)