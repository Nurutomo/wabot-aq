// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/ai/zenith-ai.js -> plugins/ai/zenith-ai.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/ai/zenith-ai.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: impor te() default -> named; m.react -> helper react() via
// sock.sock mentah; branding xorizn-bot -> wabot-aq. Karakter 'zenith-ai'
// sumber (= persona xorizn-bot) jatuh ke persona generik lib target (orbit-ai).
const { UnlimitedAI } = require('../../lib/xorizn/unlimitedai-zenith.js');
const { te } = require('../../lib/xorizn/zenith-error.js');

const pluginConfig = {
  name: "zenith-ai",
  alias: ["zenithai", "zenith", "zen", "zeni"],
  category: "ai",
  description: "Chat dengan Asisten AI wabot-aq",
  usage: ".zenith-ai <pertanyaan>",
  example: ".zenith-ai Apa itu Node.js?",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 2,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const react = (emoji) => { try { const p = sock?.sock?.sendMessage?.(m.chat, { react: { text: emoji, key: m.key } }); if (p && typeof p.catch === 'function') p.catch(() => null); } catch {} };
  const text = m.args.join(" ");
  if (!text) {
    return m.reply(
      `🤖 *wabot-aq*\n\n` +
        `> Asisten cerdas siap membantu\n\n` +
        `*PENGGUNAAN:*\n` +
        `> *${m.prefix}zenith-ai <pertanyaan>*\n\n` +
        `*CONTOH:*\n` +
        `> *${m.prefix}zenith-ai Apa itu Node.js?*`
    );
  }

  await react("🕕");

  try {
    const result = await UnlimitedAI(text, "zenith-ai");

    if (!result.status) {
      await react("☢");
      return m.reply(`❌ *wabot-aq Error*\n\n> ${result.error || "Gagal mendapatkan respons"}`);
    }

    await react("✅");
    const reply = result.answer;
    await m.reply(reply.length > 4096 ? reply.slice(0, 4096) + "..." : reply);
  } catch (e) {
    console.error(e);
    await react("☢");
    m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
