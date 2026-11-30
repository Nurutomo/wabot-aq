// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/juaraml.js -> plugins/canvas/juaraml.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] juaraml — xorizn-bot src/engine/nimbus/plugins/canvas/juaraml.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: "juaraml",
  alias: ["jua"],
  category: "canvas",
  description: "Bikin sertifikat juara Mobile Legends",
  usage: ".juaraml <nama>",
  example: ".juaraml Fauzan",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 2,
  isEnabled: true,
};

let isFontLoaded = false;
async function loadFont() {
    if (isFontLoaded) return;
    const fontBuffer = await axios.get("https://files.catbox.moe/8wqg77.ttf", { responseType: "arraybuffer" }).then(r => r.data);
    GlobalFonts.register(Buffer.from(fontBuffer), "Times New Roman");
    isFontLoaded = true;
}

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

  await loadFont();
  const name = m.text?.trim();

  if (!name) {
    return m.reply(`⚠️ Harap masukkan namanya!\nContoh: \`${m.prefix}${m.command} Fauzan\``);
  }

  if (name.length > 50) {
    return m.reply(`⚠️ Nama terlalu panjang! Maksimal 50 huruf.`);
  }

  await react("🕕");
  
  try {
    const backgroundUrl = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772230373362.jpeg";
    const bgBuffer = await axios.get(backgroundUrl, { responseType: "arraybuffer" }).then(r => r.data);
    const bg = await loadImage(Buffer.from(bgBuffer));

    const canvas = createCanvas(bg.width, bg.height);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

    let fontSize = 45;
    ctx.font = `bold italic ${fontSize}px "Times New Roman"`;
    ctx.fillStyle = "#e6c85e";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let maxTextWidth = 480;
    while (ctx.measureText(name.toUpperCase()).width > maxTextWidth && fontSize > 10) {
      fontSize--;
      ctx.font = `bold italic ${fontSize}px "Times New Roman"`;
    }

    let certX = canvas.width * 0.665;
    let certY = canvas.height * 0.555;

    ctx.save();
    ctx.fillStyle = "#090909";
    ctx.fillRect(certX - 250, certY - 40, 500, 80);
    ctx.restore();

    ctx.fillText(name.toUpperCase(), certX, certY);

    const buffer = await canvas.encode("png");
    await conn.sendFile(m.chat, buffer, 'juaraml.png', "🏆 *Sertifikat Juara ML*", m);
    await react("✅");

  } catch (err) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
