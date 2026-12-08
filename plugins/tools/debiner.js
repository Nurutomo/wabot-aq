// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/debiner.js -> plugins/tools/debiner.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot zenith tools/debiner.js — murni (tanpa API), verbatim + header.
const pluginConfig = {
  name: "debiner",
  alias: ["bintotext", "bin2teks", "decodebiner", "debi", "bint", "bin2", "dcdb"],
  category: "tools",
  description: "Mengubah kode binary menjadi teks",
  usage: ".debiner <binary>",
  example: ".debiner 01001000 01100101",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 2, energi: 0, isEnabled: true,
};

async function handler(m) {
  const input = String(m.args?.join(" ") || m.text || "").trim();
  if (!input) return m.reply(`📝 *DECODE BINARY*\n\nContoh: ${m.prefix}debiner 01001000 01100101`);
  const parts = input.split(/\s+/);
  if (parts.some(v => !/^[01]+$/.test(v))) {
    return m.reply("❌ Binary hanya boleh berisi 0 dan 1, dipisahkan spasi.");
  }
  try {
    const text = parts.map(v => String.fromCodePoint(parseInt(v, 2))).join("");
    await m.react?.("📝");
    return m.reply(`📝 *DECODE BINARY*\n\nInput:\n\`${input.slice(0, 500)}\`\n\nOutput:\n${text}`);
  } catch (e) {
    return m.reply(`❌ Binary tidak valid: ${e.message}`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
