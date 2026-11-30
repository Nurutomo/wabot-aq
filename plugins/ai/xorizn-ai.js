// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/ai/xorizn-ai.js -> plugins/ai/xorizn-ai.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/ai/xorizn-ai.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Scraper UnlimitedAI disalin verbatim ke src/scraper/unlimitedai.js di
//   samping plugin ini (jalur impor relatif sama seperti sumber).
// - m.react tidak ada di target -> m.react?.(...); m.command tidak ada di m
//   target -> command dari ctx dispatcher.
// - Baris 'globalThis.__xoriznCatch?.(e)' sumber DIBUANG (hook tak dikenal,
//   tidak ada di bot ini).
// - API app.unlimitedai.chat/api/chat terverifikasi LIVE dari VPS 2026-11-29
//   (HTTP 200, jawaban streaming berbahasa Indonesia).
const { UnlimitedAI } = require('../../lib/xorizn/unlimitedai-nimbus.js');
const te = require('../../lib/xorizn/xorizn-error.js');

const pluginConfig = {
  name: "xorizn-ai",
  alias: ["xoriznai", "xorizn", "xa", "xo"],
  category: "ai",
  description: "Chat dengan xorizn-bot — Asisten bot cerdas",
  usage: ".xorizn-ai <pertanyaan>",
  example: ".xorizn-ai Apa itu Node.js?",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 2,
  isEnabled: true,
};

async function handler(m, { sock, command }) {
  const text = m.args.join(" ");
  if (!text) {
    return m.reply(
      `🤖 *xorizn-bot*\n\n` +
        `> Asisten cerdas siap membantu\n\n` +
        `*PENGGUNAAN:*\n` +
        `> *${m.prefix}xorizn-ai <pertanyaan>*\n\n` +
        `*CONTOH:*\n` +
        `> *${m.prefix}xorizn-ai Apa itu Node.js?*`
    );
  }

  await m.react?.("🕕");

  try {
    const result = await UnlimitedAI(text, "xorizn-ai");

    if (!result.status) {
      await m.react?.("☢");
      return m.reply(`❌ *xorizn-bot Error*\n\n> ${result.error || "Gagal mendapatkan respons"}`);
    }

    await m.react?.("✅");
    const reply = result.answer;
    await m.reply(reply.length > 4096 ? reply.slice(0, 4096) + "..." : reply);
  } catch (e) {
    console.error(e);
    await m.react?.("☢");
    m.reply(te(m.prefix, command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
