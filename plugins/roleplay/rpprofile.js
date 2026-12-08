// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/roleplay/rpprofile.js -> plugins/roleplay/rpprofile.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const { getRpStats, getRpTitle, resolveRpTarget } = require('../../lib/rich-elysia-roleplay')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "rpprofile",
  alias: ["rpcard", "rpstatus", "rpp", "rps"],
  category: "roleplay",
  description: "Lihat kartu profil Roleplay, mood, dan poin affection kamu",
  usage: ".rpprofile [@user]",
  example: ".rpprofile",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m) {
  const target = resolveRpTarget(m) || m.sender;
  const stats = getRpStats(target);
  const title = getRpTitle(stats.affection);
  const topActs = Object.entries(stats.counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k, v]) => `\`${k}\` (${v}x)`)
    .join(", ") || "-";

  await m.reply(
    `╭─❖「 🎭 *ROLEPLAY PROFILE* 」\n` +
      `│ 👤 User      : @${String(target).split("@")[0]}\n` +
      `│ 🏷️ Gelar     : *${title}*\n` +
      `│ 💭 Mood      : ${stats.mood}\n` +
      `├───〔 *INTERAKSI* 〕\n` +
      `│ 💖 Affection : *${stats.affection}* poin\n` +
      `│ 📤 Aksi Kirim: *${stats.given}x*\n` +
      `│ 📥 Diterima  : *${stats.received}x*\n` +
      `│ ⭐ Favorit   : ${topActs}\n` +
      `╰─────────────────────❖\n` +
      `_Ubah mood dengan \`${m.prefix}rpmood <mood baru>\`._`,
    m.chat, { mentions: [target] } // Batch E: m.reply target (teks, chatId, options)
  );
}
module.exports = wrapRichbot(pluginConfig, handler)