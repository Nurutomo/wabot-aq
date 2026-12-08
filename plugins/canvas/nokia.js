// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/nokia.js -> plugins/canvas/nokia.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] nokia — xorizn-bot src/engine/nimbus/plugins/canvas/nokia.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: "nokia",
  alias: ["nokia"],
  category: "canvas",
  description: "Buat meme nokia",
  usage: ".nokia <nama> | <pesan>",
  example: ".nokia Bot | Halo dunia",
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

  const input = m.text?.trim();

  if (!input || !input.includes("|")) {
    return m.reply(`⚠️ Harap masukkan nama dan pesan dipisah dengan tanda |\nContoh: \`${m.prefix}${m.command} Bot|Halo semuanya\``);
  }

  const [nama, text] = input.split("|").map((v) => v.trim());

  if (!nama || !text) {
    return m.reply(`⚠️ Harap lengkapi nama dan pesan!\nContoh: \`${m.prefix}${m.command} Bot|Halo\``);
  }

  await react("🕕");

  try {
    const bgUrl = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771087955018.jpeg";
    const response = await axios.get(bgUrl, { responseType: 'arraybuffer' });
    const bg = await loadImage(Buffer.from(response.data));

    const canvas = createCanvas(bg.width, bg.height);
    const ctx = canvas.getContext("2d");

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

    ctx.font = 'bold 52px "Arial Black", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.fillText(nama, 342, 222);
    ctx.fillStyle = "#e1e5eb";
    ctx.shadowBlur = 3;
    ctx.shadowColor = "rgba(255, 255, 255, 0.5)";
    ctx.fillText(nama, 340, 220);
    ctx.shadowBlur = 0;

    ctx.font = '32px "Arial Black", sans-serif';
    ctx.fillStyle = "rgba(20, 20, 20, 0.8)";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.shadowBlur = 1;
    ctx.shadowColor = "rgba(0, 0, 0, 0.3)";

    const maxWidth = 580;
    const x = 90;
    let y = 300;
    const lineHeight = 38;

    const words = text.split(" ");
    let line = "";

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + " ";
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        ctx.fillText(line, x, y);
        line = words[n] + " ";
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, y);

    const buffer = await canvas.encode("jpeg");
    
    await conn.sendFile(m.chat, buffer, 'nokia.jpg', `📱 Pesan nokia dari ${nama}`, m);

    await react("✅");
  } catch (error) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
