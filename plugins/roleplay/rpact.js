// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot-roleplay/rpact.js -> plugins/roleplay/rpact.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "rpact",
  alias: ["rplist"],
  category: "roleplay",
  description: "Daftar lengkap aksi interaksi Roleplay Elysia",
  usage: ".rpact",
  example: ".rpact",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 0, isEnabled: true,
};

async function handler(m) {
  const p = m.prefix || ".";
  await m.reply(
    `╭─❖「 🎭 *ELYSIA ROLEPLAY ACTIONS* 」\n` +
      `│ 🤗 \`${p}hug @user\` — Peluk hangat\n` +
      `│ 🥰 \`${p}pat @user\` — Elus kepala\n` +
      `│ 💋 \`${p}kiss @user\` — Cium manis\n` +
      `│ 🫶 \`${p}cuddle @user\` — Manja bareng\n` +
      `│ 👉 \`${p}poke @user\` — Colek jahil\n` +
      `│ 🔨 \`${p}bonk @user\` — Getok becanda\n` +
      `│ 👋 \`${p}slap @user\` — Tampar dramatis\n` +
      `│ 🦷 \`${p}bite @user\` — Gigit gemas\n` +
      `│ 💃 \`${p}dance [@user]\` — Joget ceria\n` +
      `│ 😊 \`${p}blush [@user]\` — Malu-malu\n` +
      `├───〔 *PROFIL RP* 〕\n` +
      `│ 🪪 \`${p}rpprofile\`  |  💭 \`${p}rpmood <teks>\`\n` +
      `╰─────────────────────❖`
  );
}
module.exports = wrapRichbot(pluginConfig, handler)