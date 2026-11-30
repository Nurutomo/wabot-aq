// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/download/yt5so.js -> plugins/download/yt5so.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')
const cheerio = require('cheerio')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "yt5so",
    alias: [],
    category: "download",
    description: "yt5so",
    usage: ".yt5so",
    example: ".yt5so",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function yt5sIo(url) {
      try {
          const form = new URLSearchParams();
          form.append("q", url);
          form.append("vt", "home");

          const response = await axios.post('https://yt5s.io/api/ajaxSearch', form, {
              headers: {
                  "Accept": "application/json",
                  "X-Requested-With": "XMLHttpRequest",
                  "Content-Type": "application/x-www-form-urlencoded",
              },
          });

          if (response.data.status === "ok") {
              const $ = cheerio.load(response.data.data);

              if (/^(https?:\/\/)?(www\.)?(facebook\.com|fb\.watch)\/.+/i.test(url)) {
                  const videoQualities = [];
                  $('table tbody tr').each((index, element) => {
                      const quality = $(element).find('.video-quality').text().trim();
                      const downloadLink = $(element).find('a.download-link-fb').attr("href");
                      if (quality && downloadLink) {
                          videoQualities.push({ quality, downloadLink });
                      }
                  });

                  const hdVideo = videoQualities.find(v => v.quality.toLowerCase().includes('hd'));
                  const sdVideo = videoQualities.find(v => v.quality.toLowerCase().includes('sd'));
                  const videoUrl = hdVideo ? hdVideo.downloadLink : sdVideo ? sdVideo.downloadLink : null;

                  if (!videoUrl) throw new Error("Tidak ada link download yang tersedia.");
                  return { videoUrl };
              } else if (/^(https?:\/\/)?(www\.)?instagram\.com\/(p|reel)\/.+/i.test(url)) {
                  const videoUrl = $('a[title="Download Video"]').attr("href");
                  if (!videoUrl) throw new Error("Tidak ada link download yang tersedia.");
                  return { videoUrl };
              } else {
                  throw new Error("URL tidak valid. Harap masukkan URL Facebook atau Instagram.");
              }
          } else {
              throw new Error("Gagal mengambil video: " + response.data.message);
          }
      } catch (error) {
          throw error;
      }
  }

  async function handler(m, { conn, text }) {
      try {
          if (!text) throw "Masukkan URL Facebook Atau Instagram.";

          const result = await yt5sIo(text);

          if (result.videoUrl) {
              await conn.sendMessage(m.chat, { video: { url: result.videoUrl }, mimetype: 'video/mp4' }, { quoted: m });
          } else {
              throw "Gagal Download ";
          }
      } catch (error) {
          await conn.sendMessage(m.chat, { text: `Error: ${error.message || error}` }, { quoted: m });
      }
  };
module.exports = wrapRichbot(pluginConfig, handler)