// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/mvp.js -> plugins/canvas/mvp.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] mvp — xorizn-bot src/engine/nimbus/plugins/canvas/mvp.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: "mvp",
  alias: ["sertifikatmvp", "mvp", "serp"],
  category: "canvas",
  description: "Buat sertifikat MVP",
  usage: ".mvp <nama>",
  example: ".mvp Fauzan",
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

  if (!text) {
    return m.reply(`⚠️ Harap masukkan nama!\nContoh: \`${m.prefix}${m.command} Fauzan\``);
  }

  if (text.length > 20) {
    return m.reply("⚠️ Nama terlalu panjang! Maksimal 20 karakter.");
  }

  await react("🕕");

  try {
    const backgroundUrl = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772230577235.jpeg";
    
    const response = await axios.get(backgroundUrl, { responseType: 'arraybuffer' });
    const bg = await loadImage(Buffer.from(response.data));

    const canvas = createCanvas(bg.width, bg.height);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

    ctx.font = "bold 32px sans-serif";
    ctx.fillStyle = "#918A81";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(text, 640, 530);

    const buffer = await canvas.encode("png");
    
    await conn.sendFile(m.chat, buffer, 'mvp.png', "🎉 Ini dia sertifikat MVP kamu!", m);

    await react("✅");
  } catch (error) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
