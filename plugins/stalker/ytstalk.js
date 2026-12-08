// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/stalker/ytstalk.js -> plugins/stalker/ytstalk.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 12 Batch D 2026-11-29] ytstalk — richbot plugins/stalker/ytstalk.js; header donor dibuang; m.react -> m.react?.().
const yts = require('yt-search')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "ytstalk",
  alias: ["stalkyt", "youtubestalk", "ytk", "syt", "you"],
  category: "stalker",
  description: "Cek informasi channel YouTube berdasarkan nama atau handle",
  usage: ".ytstalk <nama channel>",
  example: ".ytstalk MrBeast",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 5, energi: 1, isEnabled: true,
};

async function handler(m, { sock }) {
  const query = String(m.text || "").trim().replace(/^@/, "");
  if (!query) return m.reply(`▶️ Masukkan nama channel YouTube!\n> Contoh: \`${m.prefix}ytstalk MrBeast\``);

  await m.react?.("🔎");
  try {
    const res = await yts(query);
    const ch = res?.channels?.[0];
    if (!ch) {
      await m.react?.("❌");
      return m.reply(`❌ Channel YouTube *${query}* tidak ditemukan.`);
    }

    const caption =
      `╭─❖「 ▶️ *YOUTUBE STALKER* 」\n` +
      `│ 📺 Channel    : *${ch.name || "-"}*\n` +
      `│ 👥 Subscriber : *${ch.subCountLabel || Number(ch.subCount || 0).toLocaleString("id-ID")}*\n` +
      `│ 🎬 Video      : *${ch.videoCountLabel || ch.videoCount || "-"}*\n` +
      `│ 🔗 Link       : ${ch.url || "-"}\n` +
      `╰─────────────────────❖`;

    const thumb = ch.image || ch.thumbnail;
    if (thumb) {
      const fullThumb = thumb.startsWith("//") ? `https:${thumb}` : thumb;
      try {
        await sock.sendMessage(m.chat, { image: { url: fullThumb }, caption }, { quoted: m });
        await m.react?.("✅");
        return;
      } catch {}
    }

    await m.reply(caption);
    await m.react?.("✅");
  } catch (err) {
    await m.react?.("❌");
    await m.reply(`❌ Gagal mengambil info YouTube: ${err.message}`);
  }
}
module.exports = wrapRichbot(pluginConfig, handler)