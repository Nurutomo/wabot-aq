// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/fakefbkomen.js -> plugins/canvas/fakefbkomen.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch C 2026-11-29] fakefbkomen — xorizn-bot src/engine/nimbus/plugins/canvas/fakefbkomen.js (ISC).
// Adaptasi dari sumber:
// - 'src/lib/baileys.js' (downloadMediaMessage/getContentType) tidak ada di target -> cek 'mtype' + 'msgObj.download()'.
// - Kirim gambar via 'conn.sendFile' ganti 'sock.sendMessage' gaya mentah.
// - 'm.react' tidak ada di target -> helper 'reactMsg' via raw sock.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const te = require('../../lib/xorizn/xorizn-error.js');

const pluginConfig = {
  name: "fakefbkomen",
  alias: ["fbkomen", "komenfb", "fkfb", "fbk", "kome"],
  category: "canvas",
  description: "Bikin gambar komentar palsu facebook",
  usage: ".fakefbkomen <nama>|<komentar> (reply/kirim foto)",
  example: ".fakefbkomen Fauzan|Ini komentar saya",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 2,
  isEnabled: true,
};

async function reactMsg(m, sock, emoji) {
  try {
    const raw = (sock && sock.sock) || sock
    if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
  } catch {}
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + " ";
    const testWidth = ctx.measureText(testLine).width;

    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line, x, y);
      line = words[n] + " ";
      y += lineHeight;
    } else {
      line = testLine;
    }
  }

  ctx.fillText(line, x, y);
}

async function handler(m, { sock, conn }) {
  const text = m.text?.trim();
  if (!text || !text.includes("|")) {
    return m.reply(`⚠️ Harap masukkan nama dan komentar yang dipisahkan dengan tanda |!\nContoh: \`${m.prefix}${m.command} Fauzan|Ini komentar\``);
  }

  const [nama, ...komenArr] = text.split("|");
  const komentar = komenArr.join("|").trim();

  let media = null;
  const msgObj = m.quoted?.mtype === 'imageMessage' ? m.quoted : (m.mtype === 'imageMessage' ? m : null);

  if (!msgObj) {
    return m.reply(`⚠️ Harap kirim atau reply foto dengan perintah \`${m.prefix}${m.command}\``);
  }
  
  await reactMsg(m, sock, "🕕");
  
  try {
    media = await msgObj.download();
    if (!media) throw new Error("Gagal membaca media");

    const avatar = await loadImage(media);
    const canvas = createCanvas(1280, 780);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#1877f2";
    ctx.fillRect(0, 0, canvas.width, 60);

    ctx.fillStyle = "#f0f2f5";
    ctx.fillRect(0, 60, canvas.width, canvas.height - 60);

    const postWidth = 800;
    const postX = (canvas.width - postWidth) / 2;
    const postY = 100;

    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,0.1)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    roundedRect(ctx, postX, postY, postWidth, 600, 10);
    ctx.fill();
    ctx.shadowColor = "transparent";

    const postHeaderY = postY + 20;
    ctx.save();
    ctx.beginPath();
    ctx.arc(postX + 30, postHeaderY + 20, 25, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    
    // Potong tengah untuk avatar agar proporsional
    const minSide = Math.min(avatar.width, avatar.height);
    const cropX = (avatar.width - minSide) / 2;
    const cropY = (avatar.height - minSide) / 2;
    ctx.drawImage(avatar, cropX, cropY, minSide, minSide, postX + 5, postHeaderY, 50, 50);
    ctx.restore();

    ctx.fillStyle = "#050505";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(nama.trim(), postX + 70, postHeaderY + 25);

    ctx.fillStyle = "#65676b";
    ctx.font = "13px sans-serif";
    ctx.fillText("baru saja · 🌍", postX + 70, postHeaderY + 45);

    const imgX = postX + 30;
    const imgY = postHeaderY + 80;
    const imgW = postWidth - 60;
    const imgH = 300;
    ctx.drawImage(avatar, imgX, imgY, imgW, imgH);

    ctx.fillStyle = "#050505";
    ctx.font = "16px sans-serif";
    wrapText(ctx, komentar, imgX, imgY + imgH + 40, imgW, 28);

    ctx.fillStyle = "#65676b";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText("👍 Suka · 💬 Komentar · ↗️ Bagikan", postX + 30, postY + 580);

    const buffer = await canvas.encode("png");
    await conn.sendFile(m.chat, buffer, 'fakefbkomen.png', "💬 *Fake FB Comment*", m);
    await reactMsg(m, sock, "✅");

  } catch (err) { globalThis.__xoriznCatch?.(err);
    await reactMsg(m, sock, "☢");
    m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
