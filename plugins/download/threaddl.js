// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/download/threaddl.js -> plugins/download/threaddl.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] threaddl — xorizn-bot src/engine/nimbus/plugins/download/threaddl.js (ISC).
// Adaptasi dari sumber:
// - Alias 'threads' DIPANGKAS (nama plugin 'threads' masuk daftar blokir keamanan batch ini;
//   fungsi downloader tetap jalan lewat 'tdl'/'threaddl'/'threadsdl').
// - Import 'src/lib/xorizn-error.js' (te) tidak ada di target -> pesan error literal.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - 'he' 2.0.0 (CJS) tidak menyediakan export 'default' di ESM (pola sama seperti
//   cheerio di Stage 14) -> impor namespace 'import * as he'.
// - Kirim media lewat raw sock (LegacyClient.sendMessage gaya lama tidak meneruskan
//   'albumMessage' apa adanya; raw Baileys sendMessage menerimanya).
// - penangkap error global sumber DIBUANG (bukan bagian target).
// - Worker proxy threadsvid.com terverifikasi dari VPS: merespon JSON error terstruktur
//   untuk URL palsu ("post id not valid"), jadi host hidup; butuh URL postingan asli.
const axios = require('axios');
const he = require('he');

const BASE_URL = "https://workers-playground-cool-wood-c008.accoutydusra.workers.dev";

function cleanText(text) {
  return he.decode(String(text || "")).replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function uniqueByUrl(list = []) {
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item?.url || seen.has(item.url)) continue;
    seen.add(item.url);
    result.push(item);
  }
  return result;
}

function normalizeResult(data = {}) {
  const result = [];

  const videoQualities = uniqueByUrl(data.video?.qualities || []);
  for (const item of videoQualities) {
    result.push({
      Type: "video",
      Quality: item.quality || null,
      Result_url: item.url
    });
  }

  const images = uniqueByUrl(data.images?.urls || []);
  for (const item of images) {
    result.push({
      Type: "image",
      Result_url: item.url
    });
  }

  return result;
}

const pluginConfig = {
  name: "threaddl",
  alias: ["tdl", "threadsdl", "thrl"],
  category: "download",
  description: "Download foto dan video dari postingan Threads tanpa repot!",
  usage: ".tdl <url>",
  example: ".tdl https://www.threads.net/@xxx/post/xxx",
  cooldown: 10,
  energi: 1,
  isEnabled: true
};

async function handler(m, { sock }) {
  const raw = (sock && sock.sock) || sock
  const react = async (emoji) => {
    try {
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const url = m.text?.trim();

  if (!url || !/threads/i.test(url)) {
    return m.reply("❌ *Waduh, Link Threads-nya mana nih?*\n\nKamu harus memasukkan tautan (link) dari postingan Threads yang ingin diunduh. Pastikan linknya benar ya! \n\nContoh: `.tdl https://www.threads.net/@zuck/post/xxx`");
  }

  await react("🕕");

  try {
    const res = await axios.get(BASE_URL, {
      timeout: 60000,
      validateStatus: () => true,
      params: { url: url, action: "info" },
      headers: {
        "sec-ch-ua-platform": `"Android"`,
        "user-agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36",
        "accept": "application/json",
        "sec-ch-ua": `"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"`,
        "content-type": "application/json",
        "sec-ch-ua-mobile": "?1",
        "origin": "https://threadsvid.com",
        "sec-fetch-site": "cross-site",
        "sec-fetch-mode": "cors",
        "sec-fetch-dest": "empty",
        "referer": "https://threadsvid.com/",
        "accept-language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        "priority": "u=1, i"
      }
    });

    const data = res.data || {};
    const info = data.data || {};
    const result = normalizeResult(info);

    if (res.status >= 300 || data.success !== true || result.length === 0) {
      await react("❌");
      return m.reply(`⚠️ *Aduh, gagal mengambil data dari Threads!*\n\nMungkin postingan ini bersifat privat, sudah dihapus, atau link yang kamu berikan kurang tepat.\n\nAlasan sistem: ${data.message || data.error || "Tidak diketahui"}`);
    }

    const captionText = `✨ *THREADS DOWNLOADER* ✨

Halo! Ini hasil unduhan Threads yang kamu minta:

👤 *Pembuat*: ${info.author || "Unknown"}
📝 *Teks Postingan*: ${cleanText(info.title) || cleanText(info.description) || "Tidak ada deskripsi."}
📊 *Jumlah File Media*: ${result.length} file

*Semoga bermanfaat ya!* Jangan lupa mampir lagi kalau mau download yang lain. 🚀`;

    const mediaList = [];
    for (const item of result) {
      if (item.Type === "image") {
        mediaList.push({ image: { url: item.Result_url } });
      } else if (item.Type === "video") {
        mediaList.push({ video: { url: item.Result_url } });
      }
    }

    if (mediaList.length > 1) {
      await raw.sendMessage(m.chat, { text: captionText }, { quoted: m });
      await raw.sendMessage(m.chat, { albumMessage: mediaList }, { quoted: m });
    } else if (mediaList.length === 1) {
      const media = mediaList[0];
      media.caption = captionText;
      await raw.sendMessage(m.chat, media, { quoted: m });
    }

    await react("✅");

  } catch (err) {
    console.error("[ThreadsDL]", err.message);
    await react("☢");
    m.reply("😔 *Sepertinya ada gangguan di sistemku.* \n\nTerjadi kesalahan fatal saat mencoba memproses link Threads tersebut. Silakan coba lagi nanti ya!");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
