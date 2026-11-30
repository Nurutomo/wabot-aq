// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/search/nerdfont-ambil.js -> plugins/search/nerdfont-ambil.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch C 2026-11-29] nerdfont-ambil — xorizn-bot src/engine/nimbus/plugins/search/nerdfont-ambil.js (ISC).
// Adaptasi dari sumber:
// - Guard 'font tidak ditemukan' ditambahkan (sumber langsung memakai data.download_url tanpa cek).
// - 'sock.sendMessage' dokumen-URL -> 'conn.sendFile' (type document, mimetype application/zip); thumbnail sharp dipertahankan bila berhasil dibuat.
// - Scraper nerdfonts.com dipertahankan verbatim (lihat catatan nerdfont.js).
const _sharp = require('sharp');
const axios = require('axios');
const cheerio = require('cheerio');

function getSharp() {
  return _sharp;
}
const te = require('../../lib/xorizn/xorizn-error.js');
async function nerdfonts() {
  try {
    const { data } = await axios.get(
      "https://www.nerdfonts.com/font-downloads",
    );
    const $ = cheerio.load(data);
    const result = [];
    $("div.item").each((_, rynn) => {
      const name = $(rynn).find("span.nerd-font-invisible-text").text().trim();
      const textContent = $(rynn).find("div").first().text();
      const version =
        textContent.match(/Version:\s*([^\n\r]+)/)[1].trim() || null;
      const info = textContent.match(/Info:\s*([^\n\r]+)/)[1].trim() || null;
      const preview_image =
        "https://www.nerdfonts.com" +
          $(rynn)
            .find("a.font-preview")
            .attr("style")
            .match(
              /background-image\s*:\s*url\s*\(\s*['"]?([^'"]+)['"]?\s*\)/i,
            )[1] || null;
      const preview_url =
        $(rynn).find("a.nf-oct-link_external").attr("href") || null;
      const download_url = $(rynn).find("a.nf-fa-download").attr("href");
      if (name && download_url) {
        result.push({
          name,
          version,
          info,
          preview_image,
          preview_url,
          download_url,
        });
      }
    });
    return result;
  } catch (error) {
    throw new Error(error.message);
  }
}
const pluginConfig = {
  name: "nerdfont-ambil",
  alias: ["dafont-ambil", "fontambil", "ner", "dafo", "fnt"],
  category: "search",
  description: "Cari font di DaFont",
  usage: ".nerdfont-ambil <query>",
  example: ".nerdfont-ambil Coolvetica",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};
function formatNumber(num) {
  const n = parseInt(num);
  if (isNaN(n)) return num;
  if (n >= 1000000000) return (n / 1000000000).toFixed(1) + "B";
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return n.toString();
}
async function handler(m, { sock, conn }) {
  const query = m.text?.trim()?.toLowerCase();
  if (!query)
    return m.reply(`*NERD FONT*\n\n> Masukan nama font yang ingin didownload`);
  try {
    const res = await nerdfonts();
    const data = res.find(
      (d, i) => d?.name.toLowerCase() === query.toLowerCase(),
    );
    if (!data) return m.reply(`❌ Font *${query}* tidak ditemukan. Coba \`${m.prefix}nerdfont\` untuk melihat daftar font.`);
    let thumb = undefined;
    try {
      thumb = await (
        await getSharp()
      )(
        await axios
          .get(data.preview_image, { responseType: "arraybuffer" })
          .then((res) => Buffer.from(res.data)),
      )
        .resize(50, 50)
        .toBuffer();
    } catch (e) { /* thumbnail opsional */ }
    // 'sock.sendMessage' gaya mentah (document:{url}) tidak cocok dengan tanda
    // tangan LegacyClient.sendMessage -> 'conn.sendFile' (unduh URL + kirim dokumen).
    await conn.sendFile(m.chat, data.download_url, `${data.name}.zip`, `*Done*\nJika kamu ingin mendownload lagi, ketik ${m.prefix}nerdfont lagi`, m, { type: 'document', mimetype: 'application/zip', ...(thumb ? { jpegThumbnail: thumb } : {}) });
  } catch (err) {
    return m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
