// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/dymc.js -> plugins/canvas/dymc.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] dymc — xorizn-bot src/engine/nimbus/plugins/canvas/dymc.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: "dymc",
  alias: ["dymc", "dynamiccircular", "dy"],
  category: "canvas",
  description: "Buat gambar dengan efek dynamic circular text",
  usage: ".dymc <teks>",
  example: ".dymc XORIZN BOT (sambil reply gambar)",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 2,
  isEnabled: true,
};

function drawCircularText(ctx, text, centerX, centerY, radius) {
  const chars = text.split('');
  const n = chars.length;
  const arcSpan = Math.PI * 0.7;
  const angleIncrement = n > 1 ? arcSpan / (n - 1) : 0;
  const start = Math.PI / 2 + arcSpan / 2;

  for (let i = 0; i < n; i++) {
    const char = chars[i];
    const angle = start - i * angleIncrement;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle - Math.PI / 2);
    ctx.strokeText(char, 0, 0);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  }
}

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

  const text = m.text?.trim();

  if (!text) {
    return m.reply(`⚠️ Harap masukkan teks!\nContoh: \`${m.prefix}${m.command} Halo (sambil balas gambar)\``);
  }

  const isQuotedImage = m.quoted && m.quoted.mtype === "imageMessage";
  const isImage = m.mtype === "imageMessage";

  if (!isImage && !isQuotedImage) {
    return m.reply(`⚠️ Harap kirim atau balas gambar dengan caption \`${m.prefix}${m.command} ${text}\``);
  }

  await react("🕕");

  try {
    const mediaData = isQuotedImage ? await m.quoted.download() : await m.download();

    const bgUrl = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1771157829363.jpeg";
    const bgBuffer = await axios.get(bgUrl, { responseType: 'arraybuffer' }).then(r => r.data);
    
    const bg = await loadImage(Buffer.from(bgBuffer));
    const userImg = await loadImage(mediaData);

    const canvas = createCanvas(bg.width, bg.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

    const size = 489;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2 - 12;

    const minSide = Math.min(userImg.width, userImg.height);
    const sx = (userImg.width - minSide) / 2;
    const sy = (userImg.height - minSide) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    ctx.drawImage(
      userImg,
      sx,
      sy,
      minSide,
      minSide,
      centerX - size / 2,
      centerY - size / 2,
      size,
      size
    );
    ctx.restore();

    ctx.beginPath();
    ctx.arc(centerX, centerY, size / 2 + 18, 0, Math.PI * 2);
    ctx.lineWidth = 12;
    ctx.strokeStyle = "white";
    ctx.stroke();

    ctx.save();
    const maxFontSize = 80;
    const minFontSize = 40;
    let fontSize = maxFontSize;
    if (text.length > 10) fontSize = Math.max(minFontSize, maxFontSize - (text.length - 10) * 2);
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.fillStyle = "white";
    ctx.strokeStyle = "black";
    ctx.lineWidth = 5;

    const radius = size / 2 + 80;
    drawCircularText(ctx, text.toUpperCase(), centerX, centerY + 50, radius);
    ctx.restore();

    const buffer = await canvas.encode("png");
    
    await conn.sendFile(m.chat, buffer, 'dymc.png', "✨ Berhasil membuat efek dymc!", m);

    await react("✅");
  } catch (error) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
