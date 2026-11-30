// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/sticker/pinpack.js -> plugins/sticker/pinpack.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch A 2026-11-29] Adaptasi xorizn-bot src/engine/nimbus/plugins/sticker/pinpack.js (ISC).
// xorizn-http/config/exif repo asal dihapus; sendStickerPack (tidak ada di LegacyClient) -> kirim stiker satu per satu via helper (exif packname/author).
// Kontrak target wabot-aq v2.7.0 (Baileys 7 + LegacyClient): m.react /
// m.isImage / m.isVideo / sock.sendMedia / sendImageAsSticker /
// sendStickerPack / config repo asal TIDAK ada — diganti helper
// lib/stage16-helpers.js (react lewat socket mentah, kirim gambar/
// stiker lewat conn.sendMessage/sendFile, PP lewat getProfilePicture).

const h = require('../../lib/stage16-helpers.js')
const react = (sock, m, emoji) => h.react(sock, m, emoji)
const _sharp = require('sharp');
const axios = require('axios');

function getSharp() {
  return _sharp;
}

const MAX_STICKERS = 20;
const DOWNLOAD_DELAY = 700;

async function downloadBuffer(url) {
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  return Buffer.from(res.data);
}

async function toWebpSticker(buffer) {
  return (await getSharp())(buffer)
    .resize(512, 512, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: 80 })
    .toBuffer();
}

const pluginConfig = {
  name: "pinpack",
  alias: ["ppack", "pinsticker", "pinsearchpack", "pnp", "pnst", "pck"],
  category: "sticker",
  description: "Cari gambar Pinterest lalu jadikan sticker pack",
  usage: ".pinpack <query>",
  example: ".pinpack cat",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 20,
  energi: 3,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const query = m.args?.join(" ")?.trim();

  if (!query) {
    return m.reply(
      `── .✦ 𝗣𝗜𝗡 𝗣𝗔𝗖𝗞 ✦. ── 𝜗ৎ\n\n` +
        `Cari gambar Pinterest → jadikan sticker pack!\n\n` +
        `╭─〔 Cara Pakai 〕───⬣\n` +
        `│  ✦ ${m.prefix}pinpack <query>\n` +
        `╰──────────────⬣\n\n` +
        `*${m.prefix}pinpack anime cat*\n` +
        `*${m.prefix}pinpack aesthetic*\n\n` +
        `.☘︎ ݁˖`,
    );
  }

  await react(sock, m, "🕕");

  try {
    const { data } = await axios.get(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(query)}`, { timeout: 20000 });
    const results = data?.data?.slice(0, MAX_STICKERS);

    if (!results || results.length === 0) {
      await react(sock, m, "✘");
      return m.reply(`── .✦ ──\n\n> Tidak ditemukan hasil untuk: *${query}* .☘︎ ݁˖`);
    }

    await m.reply(
      `── .✦ ──\n\n> Mengunduh *${results.length}* gambar dari Pinterest\n> Lalu dikonversi ke sticker pack... .☘︎ ݁˖`,
    );

    const stickerBuffers = [];

    for (const item of results) {
      const imageUrl = item.image_url;
      if (!imageUrl) continue;

      try {
        const buf = await downloadBuffer(imageUrl);
        const webp = await toWebpSticker(buf);
        stickerBuffers.push(webp);
        await new Promise((r) => setTimeout(r, DOWNLOAD_DELAY));
      } catch {
        continue;
      }
    }

    if (!stickerBuffers.length) {
      await react(sock, m, "✘");
      return m.reply(`── .✦ ──\n\n> Gagal mendownload gambar .☘︎ ݁˖`);
    }

    const packname = `Pinterest: ${query}`;
    const author = global.author || "Bot";

    const sent = await h.sendPackAsStickers(sock, m.chat, stickerBuffers, m, { packname, author });
    if (sent > 0) {
      await react(sock, m, "✓");
    } else {
      await react(sock, m, "✘");
      return m.reply(`── .✦ ──\n\n> Gagal mengirim sticker .☘︎ ݁˖`);
    }
  } catch (error) { 
    console.error("[PinPack] Error:", error.message);
    await react(sock, m, "✘");
    m.reply('❌ Gagal memproses: ' + (error?.message || error));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
