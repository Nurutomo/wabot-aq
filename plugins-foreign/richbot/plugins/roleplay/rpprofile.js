// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
import { getRpStats, getRpTitle, resolveRpTarget } from "../../src/lib/features/elysia-roleplay.js";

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

export { pluginConfig as config, handler };
