// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/sticker/stickerpack.js -> plugins/sticker/stickerpack.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch A 2026-11-29] Adaptasi xorizn-bot src/engine/nimbus/plugins/sticker/stickerpack.js (implementasi asli; berkas di JSON adalah stub yang mendelegasikan ke engine ini) (ISC).
// Alias sp dipangkas (tidak ada di daftar JSON + alias generik). sendStickerPack -> kirim satu per satu via helper. API getstickerpack.com live-gated (audit) — perlu verifikasi live saat smoke.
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

const pluginConfig = {
  name: "stickerpack",
  alias: ["stickersearch", "searchsticker", "sck", "stih"],
  category: "sticker",
  description: "Cari dan kirim sticker pack",
  usage: ".stickerpack <query>",
  example: ".stickerpack anime",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 20,
  energi: 2,
  isEnabled: true,
};

class StickerAPI {
  async search(query, page = 1) {
    try {
      if (!query) throw new Error("Query kosong");
      const res = await axios
        .post("https://getstickerpack.com/api/v1/stickerdb/search", {
          query,
          page,
        })
        .then((r) => r.data);
      const data = res.data.map((item) => ({
        name: item.title,
        slug: item.slug,
        url: `https://getstickerpack.com/stickers/${item.slug}`,
        image: `https://s3.getstickerpack.com/${item.cover_image || item.tray_icon_large}`,
        download: item.download_counter,
      }));
      return { status: true, data, total: res.meta.total };
    } catch (e) { 
      return { status: false, msg: e.message };
    }
  }

  async detail(slug) {
    try {
      const match = slug.match(/stickers\/([a-zA-Z0-9-]+)$/);
      const id = match ? match[1] : slug;
      const res = await axios
        .get(`https://getstickerpack.com/api/v1/stickerdb/stickers/${id}`)
        .then((r) => r.data.data);
      const stickers = res.images.map((item) => ({
        index: item.sticker_index,
        image: `https://s3.getstickerpack.com/${item.url}`,
        animated: item.is_animated !== 0,
      }));
      return { status: true, title: res.title, stickers };
    } catch (e) { 
      return { status: false, msg: e.message };
    }
  }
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

async function handler(m, { sock }) {
  const query = m.args?.join(" ")?.trim();

  if (!query) {
    return m.reply(
      `── .✦ 𝗦𝗧𝗜𝗖𝗞𝗘𝗥 𝗣𝗔𝗖𝗞 ✦. ── 𝜗ৎ\n\n` +
        `Cari dan kirim sticker pack!\n\n` +
        `╭─〔 Cara Pakai 〕───⬣\n` +
        `│  ✦ ${m.prefix}stickerpack <query>\n` +
        `╰──────────────⬣\n\n` +
        `*${m.prefix}stickerpack anime*\n` +
        `*${m.prefix}stickerpack cat*\n\n` +
        `.☘︎ ݁˖`,
    );
  }

  await react(sock, m, "🕕");

  try {
    const api = new StickerAPI();
    const search = await api.search(query);

    if (!search.status || !search.data?.length) {
      await react(sock, m, "✘");
      return m.reply(
        `── .✦ ──\n\n> Tidak ada sticker pack untuk: *${query}* .☘︎ ݁˖`,
      );
    }

    const randPick =
      search.data[Math.floor(Math.random() * search.data.length)];
    const detail = await api.detail(randPick.url);

    if (!detail.status || !detail.stickers?.length) {
      await react(sock, m, "✘");
      return m.reply(`── .✦ ──\n\n> Gagal mengambil detail sticker pack .☘︎ ݁˖`);
    }

    await m.reply(
      `── .✦ ──\n\n> Mengunduh *${randPick.name}*\n> ${Math.min(detail.stickers.length, MAX_STICKERS)} sticker .☘︎ ݁˖`,
    );

    const limited = detail.stickers.slice(0, MAX_STICKERS);
    const stickerBuffers = [];

    for (const s of limited) {
      try {
        const buf = await downloadBuffer(s.image);
        const webp = await toWebpSticker(buf);
        stickerBuffers.push(webp);
        await new Promise((r) => setTimeout(r, DOWNLOAD_DELAY));
      } catch {
        continue;
      }
    }

    if (!stickerBuffers.length) {
      await react(sock, m, "✘");
      return m.reply(`── .✦ ──\n\n> Gagal mendownload sticker .☘︎ ݁˖`);
    }

    const packname = randPick.name || global.packname || "xorizn-bot";
    const author = global.author || "Bot";

    const sent = await h.sendPackAsStickers(sock, m.chat, stickerBuffers, m, { packname, author });
    if (sent > 0) {
      await react(sock, m, "✓");
      await m.reply(
        `── .✦ ──\n\n> Berhasil kirim *${sent}* sticker dari *${packname}* .☘︎ ݁˖`,
      );
    } else {
      await react(sock, m, "✘");
      await m.reply(`── .✦ ──\n\n> Gagal mengirim sticker .☘︎ ݁˖`);
    }
  } catch (error) { 
    console.error("[StickerPack] Error:", error.message);
    await react(sock, m, "✘");
    m.reply('❌ Gagal memproses: ' + (error?.message || error));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
