// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/musiccard.js -> plugins/maker/musiccard.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] musiccard — xorizn-bot src/engine/nimbus/plugins/canvas/musiccard.js (ISC).
// Adaptasi dari sumber:
// - Alias 'spotifycard' DIPANGKAS (dimiliki RYO-YAMADA-MD plugins/maker/spotifycard.js,
//   batch yang sama; file ini tetap 'musiccard'/'mcard').
// - Unduh media: 'src/lib/baileys.js' (downloadMediaMessage/getContentType) tidak ada di
//   target -> 'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
// - Upload pixhost.to (node-upload-images) + API nexray musiccard terverifikasi HTTP 200
//   dari VPS (PNG 512x900).
const { ImageUploadService } = require('node-upload-images');
const axios = require('axios');

const pluginConfig = {
  name: "musiccard",
  alias: ["mcard", "musi"],
  category: "maker",
  description: "Membuat kartu musik (music card) keren dari gambar yang dikirim.",
  usage: ".musiccard <judul>|<nama artis>",
  example: ".musiccard Rewrite The Stars|James Arthur",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 2,
  isEnabled: true,
};

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const text = m.text?.trim();

  let mediaBuffer = null;

  if (m.quoted && m.quoted.mtype === "imageMessage") {
    try {
      mediaBuffer = await m.quoted.download();
    } catch (e) {
      return m.reply("😔 *Gagal mendownload gambar.* Coba kirim ulang gambarnya ya.");
    }
  } else if (m.quoted) {
    return m.reply("❌ *Waduh, itu bukan gambar!*\n\nKamu harus me-reply (membalas) pesan berupa *gambar* dengan format `.musiccard <judul>|<nama>`.\n\nContoh: \nBalas gambar temanmu, lalu ketik: `.musiccard Perfect|Ed Sheeran`");
  } else if (m.mtype === "imageMessage") {
    try {
      mediaBuffer = await m.download();
    } catch (e) {
      return m.reply("😔 *Gagal mendownload gambar.* Coba kirim ulang gambarnya ya.");
    }
  } else {
    return m.reply("❌ *Waduh, gambarnya mana nih?*\n\nKamu harus mengirim sebuah gambar dengan caption (teks pelengkap) `.musiccard <judul>|<nama>` atau reply gambar yang sudah ada.\n\nContoh: \nKirim gambar dengan caption: `.musiccard Perfect|Ed Sheeran`");
  }

  if (!mediaBuffer) {
    return m.reply("❌ *Gambar tidak terdeteksi!* Pastikan kamu mengirim gambar dengan benar.");
  }

  if (!text) {
    return m.reply("❌ *Judul lagu dan artis belum diisi!*\n\nFormat penulisan yang benar adalah: `.musiccard <judul>|<nama>`\nPisahkan judul dan nama artis dengan simbol pita ( | ).");
  }

  let judul = text;
  let nama = "Unknown Artist";

  if (text.includes("|")) {
    const parts = text.split("|");
    judul = parts[0].trim();
    nama = parts[1].trim() || m.pushName;
  }

  await react("🕕");

  try {

    const service = new ImageUploadService("pixhost.to");
    const uploadResult = await service.uploadFromBinary(mediaBuffer, "img.jpg");

    if (!uploadResult || !uploadResult.directLink) {
      await react("❌");
      return m.reply("⚠️ *Gagal mengunggah gambar!* Pastikan ukuran gambarnya tidak terlalu besar dan coba lagi ya.");
    }

    const apiUrl = `https://api.nexray.eu.cc/canvas/musiccard?judul=${encodeURIComponent(judul)}&nama=${encodeURIComponent(nama)}&image_url=${encodeURIComponent(uploadResult.directLink)}`;

    const res = await axios.get(apiUrl, {
      responseType: "arraybuffer",
      timeout: 30000
    });

    if (res.headers["content-type"] && !res.headers["content-type"].includes("image")) {
      await react("❌");
      return m.reply("⚠️ *Gagal membuat Music Card.* Server merespon dengan format yang salah.");
    }

    const cardBuffer = Buffer.from(res.data);

    await conn.sendFile(m.chat, cardBuffer, 'musiccard.png', `✨ *MUSIC CARD BERHASIL DIBUAT!* ✨\n\n🎧 *Judul*: ${judul}\n🎤 *Artis*: ${nama}\n\nKeren banget kan hasilnya? Pamerin ke teman-temanmu yuk! 🚀`, m);

    await react("✅");

  } catch (err) {
    console.error("[Music Card]", err.message);
    await react("☢");
    m.reply("😔 *Terjadi masalah di sistem kami.* \n\nSistem gagal menghubungi server pembuat kartu. Silakan coba beberapa saat lagi ya.");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
