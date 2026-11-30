// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/gura.js -> plugins/canvas/gura.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] gura — xorizn-bot src/engine/nimbus/plugins/canvas/gura.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: 'src/lib/baileys.js' (downloadMediaMessage/getContentType) tidak ada di
//   target -> 'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
// - Upload catbox.moe + API nexray gura terverifikasi HTTP 200 dari VPS (PNG 720x720).
const FormData = require('form-data');
const fetch = require('node-fetch');
const mime = require('mime-types');

const pluginConfig = {
  name: "gura",
  alias: ["guracanvas", "grc"],
  category: "canvas",
  description: "Bikin efek canvas gura dari fotomu",
  usage: ".gura (reply/kirim foto)",
  example: ".gura",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function uploadToCatbox(buffer, filename = "file.jpg") {
  const form = new FormData();
  form.append("reqtype", "fileupload");
  form.append("fileToUpload", buffer, {
    filename,
    contentType: mime.lookup(filename) || "image/jpeg",
  });

  const res = await fetch("https://catbox.moe/user/api.php", {
    method: "POST",
    body: form,
    headers: form.getHeaders(),
    timeout: 30000,
  });

  if (!res.ok) throw new Error("Catbox gagal");
  const url = await res.text();
  if (!url.startsWith("http")) throw new Error("Invalid response");
  return url;
}

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  let media = null;

  if (m.quoted) {
    if (m.quoted.mtype !== "imageMessage") {
      return m.reply("⚠️ Kak, tolong reply ke pesan gambar ya!");
    }
    try {
      media = await m.quoted.download();
    } catch (e) {
      return m.reply("❌ Gagal membaca media, coba lagi!");
    }
  } else if (m.mtype === "imageMessage") {
    try {
      media = await m.download();
    } catch (e) {
      return m.reply("❌ Gagal membaca media, coba lagi!");
    }
  } else {
    return m.reply(`🦈 *GURA CANVAS*\n\nKirim atau reply foto dengan perintah \`${m.prefix}gura\` untuk memberikan efek Gura!`);
  }

  if (!media) return m.reply("❌ Gagal membaca media, coba lagi!");

  await react("🕕");

  try {
    const imgUrl = await uploadToCatbox(media);

    const apiUrl = `https://api.nexray.eu.cc/canvas/gura?url=${encodeURIComponent(imgUrl)}`;
    const res = await fetch(apiUrl);

    if (!res.ok) throw new Error("API Nexray error");

    const buffer = Buffer.from(await res.arrayBuffer());

    await conn.sendFile(m.chat, buffer, 'gura.png', "🦈 *RAWWRR! Gura is here!*", m);
    await react("✅");

  } catch (err) {
    console.error("[Gura]", err?.message || err);
    await react("☢");
    m.reply("😔 *Terjadi masalah di sistem kami.* \n\nSistem gagal membuat canvas Gura. Silakan coba beberapa saat lagi ya.");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
