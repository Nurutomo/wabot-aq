// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/anime/anime-ongoing.js -> plugins/anime/anime-ongoing.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/lumen/plugins/anime/anime-ongoing.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber (scraper DITULIS ULANG):
// - URL musim DIPERBARUI summer-2024 -> fall-2026 (musim berjalan saat
//   adaptasi; URL musim ini akan usang tiap musim — perlu bump tiap musim).
// - SELEKTOR DITULIS ULANG: tata letak livechart.me sudah berubah total
//   (tidak ada lagi #content, h3, time[data-anime-card-target]). Selektor baru
//   (diverifikasi dari VPS 2026-11-29, 111 artikel terbaca):
//   judul a[data-anime-item-target="preferredTitle"], tag
//   ol.lc-anime-details-card__tags li a, poster
//   img[data-anime-item-target="poster"], episode berikutnya strong di overlay
//   jadwal + time[data-controller="countdown"][data-timestamp], studio
//   ol.lc-anime-details-card__studios li a, sumber (adaptasi) dan total
//   episode dari div.lc-anime-details-card__metadata.
// - axios dipakai tanpa UA kustom (berhasil 200 dari VPS; curl tanpa UA kena 403).
// - Filter hari tetap: .ongoing <senin|selasa|...>. Bila hasil kosong (mis.
//   struktur situs berubah lagi / musim habis), balas pesan jelas, bukan teks kosong.
const axios = require('axios');
const cheerio = require('cheerio'); // cheerio 1.x tanpa default export
const moment = require('moment');

moment.locale('id');

const SEASON_URL = "https://www.livechart.me/fall-2026/tv";

const livecharttba = async () => {
  let { data } = await axios.get(SEASON_URL, { timeout: 20000 });
  const $ = cheerio.load(data);
  const Result = [];
  $("article").each((i, e) => {
    const el = $(e);
    const judul = el.find('a[data-anime-item-target="preferredTitle"]').text().trim();
    if (!judul) return;
    const image = el.find('img[data-anime-item-target="poster"]').attr("src") || "";
    const eps = el.find(".lc-anime-details-card__poster-overlays__release-state strong").first().text().trim();
    const timestamp = el.find('time[data-controller="countdown"]').attr("data-timestamp");
    const jadwal = timestamp ? moment.unix(timestamp).format("YYYY-MM-DD HH:mm:ss") : "-";

    let countdown = "-";
    if (timestamp) {
      const now = moment();
      const releaseDate = moment.unix(timestamp);
      const duration = moment.duration(releaseDate.diff(now));
      countdown = `${duration.days()}d ${duration.hours()}h ${duration.minutes()}m ${duration.seconds()}s`;
    }

    const studio = el.find(".lc-anime-details-card__studios li a").map((_, b) => $(b).text().trim()).get().join(", ");
    const metaParts = el.find(".lc-anime-details-card__metadata > div").map((_, b) => $(b).text().trim()).get();
    const adaptasi = metaParts[0] ? "Diadaptasi dari " + metaParts[0] : "";
    const tags = [];
    el.find(".lc-anime-details-card__tags li a").each((_, b) => {
      const a = $(b).text().trim();
      if (a) tags.push(a);
    });
    const hari = timestamp ? moment.unix(timestamp).format('dddd') : "";
    Result.push({
      judul,
      tags,
      jadwal,
      countdown,
      image,
      studio,
      adaptasi,
      eps,
      hari
    });
  });
  return Result;
};

let handler = async (m, { conn, command, args }) => {
  let hariFilter = args[0] ? args[0].toLowerCase() : null;
  let anime = await livecharttba();
  if (hariFilter) {
    anime = anime.filter(a => a.hari.toLowerCase() === hariFilter);
  }
  if (!anime.length) {
    return m.reply(`❌ *Tidak ada anime ongoing${hariFilter ? ` hari ${hariFilter}` : ''}.*\n\n> Coba tanpa filter hari, atau cek lagi nanti (jadwal musim bisa berubah).`);
  }
  let hasil = anime
    .map(
      (a, i) =>
        `*${i + 1}. ${a.judul.toUpperCase()}*\n_*• Genre:* ${a.tags.join(" ")}_\n_*• Studio:* ${a.studio}_\n_*• Adaption:* ${a.adaptasi}_\n_*• Next Eps:* ${a.eps}_\n_*• Date:* ${a.jadwal}_\n_*• Countdown:* ${a.countdown}_`
    )
    .join("\n\n");
  m.reply(hasil);
};

handler.help = ['ongoing [hari]'];
handler.command = ['ongoing', 'ong'];
handler.tags = ['anime'];
handler.register = true

module.exports = handler;
