// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/search/soundcloud.js -> plugins/search/soundcloud.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const { load } = require('cheerio');
const fetch = require('node-fetch');

const pluginConfig = {
  name: "scsearch",
  alias: ["scs", "scse"],
  category: "search",
  description: "Cari lagu di SoundCloud",
  usage: ".scsearch judul",
  example: ".scsearch Only We Know",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function scSearch(q) {
  const url = "https://m.soundcloud.com/search?q=" + encodeURIComponent(q);
  const res = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0",
    },
  });
  const html = await res.text();
  const $ = load(html);
  const jsonText = $("#__NEXT_DATA__").text();
  if (!jsonText) return [];
  const json = JSON.parse(jsonText);

  const tracks = json.props.pageProps.initialStoreState.entities.tracks;
  if (!tracks) return [];

  const result = Object.values(tracks)
    .filter((v) => v && v.data && v.data.title)
    .map((v) => {
      const d = v.data;
      return {
        id: d.id || "-",
        title: d.title || "-",
        url: d.permalink_url || "-",
        user_id: d.user_id || "-",
        artwork: d.artwork_url || null,
        duration: d.duration || "-",
        plays: d.playback_count || "-",
        likes: d.likes_count || "-",
        comments: d.comment_count || "-",
        reposts: d.reposts_count || "-",
        created_at: d.created_at || "-",
      };
    });

  return result;
}

async function handler(m, { args, sock }) {
  if (!args[0]) {
    let txt = `🎵 *SOUNDCLOUD SEARCH* 🎵\n\n`;
    txt += `Halo kak! Mau cari lagu apa hari ini?\n\n`;
    txt += `*Cara Pakai:*\n`;
    txt += `👉 \`${m.prefix}soundcloud <judul lagu>\`\n\n`;
    txt += `*Contoh:*\n`;
    txt += `\`${m.prefix}soundcloud Only We Know\``;
    return m.reply(txt);
  }


  try {
    const data = await scSearch(args.join(" "));
    if (!data.length) {
      return m.reply(`❌ Aduh kak, lagunya nggak ketemu nih! Coba cari dengan judul yang beda ya. 😭`);
    }
    let thumb = data.find((v) => v.artwork)?.artwork || null;
    let txt = `🎧 *HASIL PENCARIAN SOUNDCLOUD* 🎧\n\n`;
    let contentTxt = "";
    const limit = Math.min(data.length, 5);
    for (let i = 0; i < limit; i++) {
      contentTxt += `🎵 *Title :* ${data[i].title}\n`;
      contentTxt += `🔗 *Url :* ${data[i].url}\n`;
      contentTxt += `👁️ *Views :* ${data[i].plays}\n`;
      contentTxt += `❤️ *Likes :* ${data[i].likes}\n`;
      contentTxt += `💬 *Comments :* ${data[i].comments}\n`;
      contentTxt += `🔁 *Reposts :* ${data[i].reposts}`;
      if (i < limit - 1) contentTxt += `\n\n`;
    }
    txt += contentTxt.trim().split("\n").map(line => line.trim() ? `${line}` : ``).join("\n");
    txt += `\n\n`;
    if (thumb) {
      await sock.sendMessage(m.chat, { image: { url: thumb }, caption: txt.trim() }, { quoted: m });
    } else {
      await m.reply(txt.trim());
    }
  } catch (e) {
    m.reply(`❌ Maaf kak, terjadi kesalahan sistem!\nError: ${e.message}`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
module.exports.scSearch = scSearch;
