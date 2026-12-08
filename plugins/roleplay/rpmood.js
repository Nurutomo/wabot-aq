// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/rpmood.js -> plugins/roleplay/rpmood.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { getRpStats, saveRpStats } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "rpmood",
  alias: ["setmood", "stmd"],
  category: "roleplay",
  description: "Atur status mood Roleplay di kartu profilmu",
  usage: ".rpmood <teks mood>",
  example: ".rpmood 🌸 Lagi bahagia",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m) {
  const mood = String(m.text || "").trim().slice(0, 40);
  if (!mood) {
    return m.reply(`💭 Masukkan teks mood kamu!\n> Contoh: \`${m.prefix}rpmood 🌸 Lagi santai\``);
  }
  const stats = getRpStats(m.sender);
  stats.mood = mood;
  saveRpStats(m.sender, stats);
  await m.reply(`✅ Mood Roleplay kamu diperbarui menjadi: *${mood}*`);
}
module.exports = wrapRichbot(pluginConfig, handler)