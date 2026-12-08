// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/orbit/plugins/ai/orbit-ai.js -> plugins/ai/orbit-ai.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Stage 12 Batch C (2026-11-29): adaptasi dari xorizn-bot orbit-ai.js.
// - Hapus impor orbit-error.js (butuh config orbit sumber): pesan error ditulis inline.
// - Hapus m.react (tidak ada di smsg target).
// - Impor UnlimitedAI tetap ke ../../src/scraper/unlimitedai.js — di target itu
//   shim ESM yang me-re-export lib/unlimitedai.cjs (lib bersama Stage 6).
// - Branding "xorizn-bot" -> "wabot-aq" (pola Stage 6: persona dinetralkan).
const { UnlimitedAI } = require('../../lib/xorizn/unlimitedai-orbit.js');

const pluginConfig = {
  name: "orbit-ai",
  alias: ["orbitai", "orbit", "orb", "orbi"],
  category: "ai",
  description: "Chat dengan wabot-aq — Asisten bot cerdas",
  usage: ".orbit-ai <pertanyaan>",
  example: ".orbit-ai Apa itu Node.js?",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 2,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const text = m.args.join(" ");
  if (!text) {
    return m.reply(
      `🤖 *wabot-aq*\n\n` +
        `> Asisten cerdas siap membantu\n\n` +
        `*PENGGUNAAN:*\n` +
        `> *${m.prefix}orbit-ai <pertanyaan>*\n\n` +
        `*CONTOH:*\n` +
        `> *${m.prefix}orbit-ai Apa itu Node.js?*`
    );
  }

  try {
    const result = await UnlimitedAI(text, "orbit-ai");

    if (!result.status) {
      return m.reply(`❌ *wabot-aq Error*\n\n> ${result.error || "Gagal mendapatkan respons"}`);
    }

    const reply = result.answer;
    await m.reply(reply.length > 4096 ? reply.slice(0, 4096) + "..." : reply);
  } catch (e) {
    console.error(e);
    m.reply(`❌ *wabot-aq Error*\n\n> Terjadi kesalahan, silakan coba lagi nanti.`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
