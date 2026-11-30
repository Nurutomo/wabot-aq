// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/jmk48.js -> plugins/canvas/jmk48.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] jmk48 — xorizn-bot src/engine/nimbus/plugins/canvas/jmk48.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: "jmk48",
  alias: [],
  category: "canvas",
  description: "Bikin gambarmu jadi member JMK48",
  usage: ".jmk48 (reply/kirim foto)",
  example: ".jmk48",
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

  let media = null;
  const isQuotedImage = m.quoted && m.quoted.mtype === "imageMessage";
  const isImage = m.mtype === "imageMessage";

  if (!isImage && !isQuotedImage) {
    return m.reply(`⚠️ Harap kirim atau reply foto profil dengan perintah \`${m.prefix}${m.command}\``);
  }

  await react("🕕");
  
  try {
    try { media = isQuotedImage ? await m.quoted.download() : await m.download(); } catch (e) { media = null; }
    if (!media) throw new Error("Gagal membaca media");

    const frameURL = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772230335511.png";
    const frameBuffer = await axios.get(frameURL, { responseType: "arraybuffer" }).then(r => r.data);

    const userImg = await loadImage(media);
    const frameImg = await loadImage(Buffer.from(frameBuffer));

    const canvas = createCanvas(frameImg.width, frameImg.height);
    const ctx = canvas.getContext("2d");

    const centerX = canvas.width / 2;
    const centerY = Math.round(canvas.height * 0.5);
    const radius = Math.round(canvas.width * 0.4);

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    
    // Sesuaikan posisi jika rasio foto bukan 1:1, potong ke tengah
    const minSide = Math.min(userImg.width, userImg.height);
    const cropX = (userImg.width - minSide) / 2;
    const cropY = (userImg.height - minSide) / 2;
    
    ctx.drawImage(userImg, cropX, cropY, minSide, minSide, centerX - radius, centerY - radius, radius * 2, radius * 2);
    ctx.restore();

    ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);

    const buffer = await canvas.encode("png");
    await conn.sendFile(m.chat, buffer, 'jmk48.png', "🎤 *JMK48 Member*", m);
    await react("✅");

  } catch (err) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
