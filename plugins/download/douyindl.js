// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/download/douyindl.js -> plugins/download/douyindl.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
const axios = require('axios');

const pluginConfig = {
  name: "douyindl",
  alias: ["douyin", "dydl", "dyn"],
  category: "download",
  description: "Download video/audio dari Douyin (TikTok China)",
  usage: ".douyindl <url>",
  example: ".douyindl https://v.douyin.com/xxx",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 1,
  isEnabled: true,
};

async function douyinFetch(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await axios.get(`https://api.azbry.com/api/downloader/douyin?url=${encodeURIComponent(url)}`, { timeout: 30000 });
      if (res.data?.status && res.data?.result) {
        return res.data;
      }
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  throw new Error("Gagal mengambil data dari server");
}

async function handler(m, { sock }) {
  const text = m.text?.trim();
  if (!text) {
    m.react?.("❌");
    return m.reply(
      `🎵 *Douyin Downloader*\n\n` +
        `Download video atau audio dari Douyin (TikTok China).\n\n` +
        `*PENGGUNAAN:*\n` +
        `> *${m.prefix}douyindl <link>*\n\n` +
        `*CONTOH:*\n` +
        `> *${m.prefix}douyindl https://v.douyin.com/xxx*`,
    );
  }

  m.react?.("🕕");

  try {
    const data = await douyinFetch(text);
    const result = data.result;

    let caption = `🎵 *${result.platform || "Douyin"}*\n\n${result.title || ""}`;

    if (result.video) {
      await sock.sendMessage(m.chat, {
        video: { url: result.video },
        caption,
      }, { quoted: m });
    }

    if (result.audio) {
      await sock.sendMessage(m.chat, {
        audio: { url: result.audio },
        mimetype: "audio/mpeg",
      }, { quoted: m });
    }

    m.react?.("✅");
  } catch (e) {
    console.error(e);
    m.react?.("☢");
    m.reply("❌ Gagal mengambil data Douyin, coba lagi nanti");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
