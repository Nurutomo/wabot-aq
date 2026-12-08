// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/tools/getpaste.js -> plugins/tools/getpaste.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot nimbus tools/getpaste.js — impor xorizn-time/xorizn-error (path tidak ada) dibuang; baris anomali __xoriznCatch dihapus; m.react diguard; null-check paste kosong. Pastebin raw live (probe 200).
const axios = require('axios');
const pluginConfig = {
  name: "getpaste",
  alias: ["pastebin", "getpb", "gtps", "past"],
  category: "tools",
  description: "Ambil konten dari Pastebin",
  usage: ".getpaste <link pastebin>",
  example: ".getpaste https://pastebin.com/Gu8RZaqv",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

class GetPastebin {
  constructor() {
    this.url = "https://pastebin.com/raw/";
  }

  _id(link) {
    const match = link.match(/pastebin\.com\/(?:raw\/)?([a-zA-Z0-9]+)/);
    return match ? match[1] : link;
  }

  async fetch(link) {
    const id = this._id(link);
    if (!id) return null;

    try {
      const req = await fetch(this.url + id);
      if (!req.ok) return null;
      return await req.text();
    } catch {
      return null;
    }
  }
}

async function handler(m) {
  const text = m.text?.trim();

  if (!text || !text.includes("pastebin.com")) {
    return m.reply(
      `📋 *ɢᴇᴛ ᴘᴀsᴛᴇʙɪɴ*\n\n` +
      `> Masukkan link Pastebin yang valid\n\n` +
      `> Contoh: \`${m.prefix}getpaste https://pastebin.com/Gu8RZaqv\``,
    );
  }

  m.react?.("📋");

  try {
    const data = await new GetPastebin().fetch(text);
    if (!data) return m.reply('❌ Pastebin kosong / tidak ditemukan.');
    await m.reply(data);
    m.react?.("✅");
  } catch (err) {
    m.react?.('❌');
    m.reply('❌ Gagal mengambil pastebin.')
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
