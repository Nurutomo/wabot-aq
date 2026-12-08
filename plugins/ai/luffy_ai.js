// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/ai/luffy_ai.js -> plugins/ai/luffy_ai.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/ai/luffy_ai.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: impor te() diubah default -> named (shim zenith-error mengekspor
// default objek {te}); m.react (tidak ada di target) -> helper react() via
// sock.sock mentah; branding xorizn-bot -> wabot-aq. Karakter 'luffy-ai'
// disediakan shim src/scraper/unlimitedai.js (lib target hanya punya orbit-ai).
const { UnlimitedAI } = require('../../lib/xorizn/unlimitedai-zenith.js');
const { te } = require('../../lib/xorizn/zenith-error.js');

const pluginConfig = {
  name: "luffyai",
  alias: ["luffy", "monkeydluffy", "mugiwara", "luf", "monk", "mug"],
  category: "ai",
  description: "Chat dengan Monkey D. Luffy — Calon Raja Bajak Laut dari Topi Jerami! 🏴‍☠️",
  usage: ".luffyai <pertanyaan>",
  example: ".luffyai Halo Luffy!",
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
      `🏴‍☠️ *ᴍᴏɴᴋᴇʏ ᴅ. ʟᴜꜰꜰʏ* 🏴‍☠️\n\n` +
      `╭━━━━━━━━━━━━━━━━━━━━━⬣\n` +
      `┃ 👒 *Monkey D. Luffy*\n` +
      `┃\n` +
      `┃ > Kapten Bajak Laut Topi Jerami\n` +
      `┃ > Manusia Karet pemakan buah Gomu Gomu\n` +
      `┃ > Suka bilang "Shishishi!" kalau tertawa\n` +
      `┃ > Suka banget makan daging! 🍖\n` +
      `┃ > Impian: jadi Raja Bajak Laut 👑\n` +
      `┃\n` +
      `┃ ✦ *Cara Pakai*\n` +
      `┃\n` +
      `┃   ${m.prefix}luffyai <pertanyaan>\n` +
      `┃\n` +
      `┃ ✦ *Contoh*\n` +
      `┃\n` +
      `┃   ${m.prefix}luffyai Halo Luffy!\n` +
      `┃   ${m.prefix}luffyai Mau makan daging?\n` +
      `┃\n` +
      `┃ 💗 *wabot-aq:* Mau ngobrol sama Luffy darling~?\n` +
      `╰━━━━━━━━━━━━━━━━━━━━━⬣`
    );
  }

  await react("🍖");

  try {
    const result = await UnlimitedAI(text, "luffy-ai");

    if (!result.status) {
      await react("💔");
      return m.reply(
        `💔 *ʟᴜꜰꜰʏ ᴀɪ ᴇʀʀᴏʀ*\n\n` +
        `> ${result.error || "Gagal mendapatkan respons darling~"}\n\n` +
        `> Coba lagi ya 🥺`
      );
    }

    await react("✅");
    const reply = result.answer;
    await m.reply(reply.length > 4096 ? reply.slice(0, 4096) + "..." : reply);
  } catch (e) {
    console.error(e);
    await react("💔");
    m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
