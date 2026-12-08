// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/anime/konachan.js -> plugins/anime/konachan.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 14 Batch D 2026-11-29] konachan — REWRITE Stage 14 Batch D (scraper sumber ../../src/scraper/konachan.js TIDAK ADA di repo audit xorizn-bot); memakai API publik konachan.net/post.json langsung (tanpa key); DIPAKSA rating:safe (booru tanpa filter bisa mengembalikan konten eksplisit — batch ini tanpa NSFW baru); m.react -> helper raw sock; konachan.net/post.json?tags=rating:safe HTTP 200 dari VPS.
const axios = require('axios');

const pluginConfig = {
  name: "konachan",
  alias: ["konasearch", "kona", "konaimg", "knch", "knsr", "knm"],
  category: "anime",
  description: "Cari gambar anime dari konachan (rating safe saja)",
  usage: ".konachan <tags>",
  example: ".konachan long_hair blue_eyes",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { conn, args, text, usedPrefix }) {
  const sock = conn.sock || conn
  const react = async (emoji) => {
    try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  const pfx = usedPrefix || '.'
  const query = (args || []).join(' ').trim() || (text || '').trim()
  if (!query) {
    let txt = `🌸 *KONACHAN SEARCH* 🌸\n\n`;
    txt += `*Cara Pakai:*\n`;
    txt += `👉 \`${pfx}konachan <tag1> <tag2>\`\n\n`;
    txt += `*Contoh:*\n`;
    txt += `\`${pfx}konachan long_hair\`\n`;
    txt += `\`${pfx}konachan blue_eyes smile\`\n\n`;
    txt += `*Tags populer:*\n`;
    txt += `long_hair, blue_eyes, smile, school_uniform, nekomimi`;
    return m.reply(txt);
  }

  await react("🕕");

  try {
    let tags = query.split(/\s+/).join(' ')
    if (!/rating:/i.test(tags)) tags += ' rating:safe'
    const { data } = await axios.get('https://konachan.net/post.json', {
      params: { tags, limit: 20 },
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      timeout: 20000,
    })
    const results = (Array.isArray(data) ? data : []).filter(p => p.rating === 's' && (p.file_url || p.preview_url))
    if (!results.length) {
      await react("❌");
      return m.reply(`❌ Gambar tidak ditemukan untuk: ${query}`);
    }
    const image = results[Math.floor(Math.random() * results.length)]
    const imgUrl = image.file_url || image.preview_url
    let caption = `🌸 *KONACHAN SEARCH RESULT* 🌸\n\n`;
    caption += `🔍 *Query:* ${query}\n`;
    caption += `📊 *Total found:* ${results.length} gambar\n\n`;
    caption += `🏷️ *Tags:*\n`;
    const tagList = String(image.tags || '').split(' ').slice(0, 15).join(", ");
    caption += `${tagList}\n\n`;
    caption += `🔗 *Source:*\nhttps://konachan.net/post/show/${image.id}\n\n`;
    caption += `💕 *wabot-aq:* Selamat menikmati ♡`;
    await sock.sendMessage(m.chat, { image: { url: imgUrl }, caption }, { quoted: m });
    await react("✅");
  } catch (e) {
    console.error('[Konachan] Error:', e?.message || e);
    await react("❌");
    await m.reply(`❌ Maaf, sistem error!\n\nError: ${e?.message || e}\n\nCoba lagi nanti ya~`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
