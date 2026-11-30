// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/search/nerdfont.js -> plugins/search/nerdfont.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch C 2026-11-29] nerdfont — xorizn-bot src/engine/nimbus/plugins/search/nerdfont.js (ISC).
// Adaptasi dari sumber:
// - Nama plugin 'dafont', alias 'nerdfont' (alias 'font' DIPANGKAS — bentrok tools/fancy.js).
// - 'sock.sendButtons' tidak ada di target -> daftar font dikirim sebagai teks biasa + instruksi '.nerdfont-ambil <nama>'.
// - Scraper nerdfonts.com dipertahankan verbatim (rapuh: .match()[1] tanpa guard — gagal scrape dibalas pesan error te()).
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
  name: "dafont",
  alias: ["nerdfont", "nerd"],
  category: "search",
  description: "Cari font di DaFont",
  usage: ".dafont <query>",
  example: ".dafont Coolvetica",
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
  const query = m.text?.trim();
  try {
    const res = await nerdfonts();
    const rows = res.map((f, i) => {
      return {
        header: `Font ${f.name}`,
        title: f.info,
        description: `Version: ${f.version}`,
        id: `${m.prefix}nerdfont-ambil ${f.name}`,
      };
    });
    // 'sock.sendButtons' tidak ada di target (LegacyClient hanya punya sendButton/
    // send2Button/sendList gaya teks): kirim daftar teks + instruksi ambil.
    const shown = rows.slice(0, 40);
    const lines = shown.map((r, i) => `${i + 1}. *${r.header}* — ${r.title} (${r.description})`).join('\n');
    const more = rows.length > shown.length ? `\n\n…dan ${rows.length - shown.length} font lainnya.` : '';
    await m.reply(`🔤 *NERD FONTS* (${rows.length} font)\n\nSilahkan pilih font yang ingin kamu download dengan perintah:\n\`${m.prefix}nerdfont-ambil <nama font>\`\n\n${lines}${more}`);
  } catch (err) {
    return m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
