// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/darkness.js -> plugins/canvas/darkness.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch C 2026-11-29] darkness — xorizn-bot src/engine/nimbus/plugins/canvas/darkness.js (ISC).
// Adaptasi dari sumber:
// - 'src/lib/baileys.js' (downloadMediaMessage/getContentType) tidak ada di target -> cek 'mtype' + 'targetMsg.download()'.
// - Kirim gambar via 'conn.sendFile' ganti 'sock.sendMessage' gaya mentah.
// - 'm.react' tidak ada di target -> helper 'reactMsg' via raw sock.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const te = require('../../lib/xorizn/xorizn-error.js');

const pluginConfig = {
  name: "darkness",
  alias: ["darkness", "drakness", "dss", "drak"],
  category: "canvas",
  description: "Beri efek gelap pada gambar",
  usage: ".darkness [amount]",
  example: ".darkness 100 (sambil reply gambar)",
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

function applyDarkness(ctx, width, height, amount) {
  const img = ctx.getImageData(0, 0, width, height);

  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = Math.max(0, img.data[i] - amount);
    img.data[i + 1] = Math.max(0, img.data[i + 1] - amount);
    img.data[i + 2] = Math.max(0, img.data[i + 2] - amount);
  }

  ctx.putImageData(img, 0, 0);
}

async function handler(m, { sock, conn }) {
  const amountStr = m.text?.trim() || "50";
  const amount = parseInt(amountStr, 10);

  if (isNaN(amount) || amount < 0 || amount > 255) {
    return m.reply("⚠️ Parameter amount harus angka antara 0 - 255.");
  }

  const isQuotedImage = m.quoted && m.quoted.mtype === "imageMessage";
  const isImage = m.mtype === "imageMessage";

  if (!isImage && !isQuotedImage) {
    return m.reply(`⚠️ Harap kirim atau balas gambar dengan caption \`${m.prefix}${m.command} ${amount}\``);
  }

  await reactMsg(m, sock, "🕕");

  try {
    const targetMsg = isQuotedImage ? m.quoted : m;
    const mediaData = await targetMsg.download();

    const img = await loadImage(mediaData);
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(img, 0, 0);
    applyDarkness(ctx, canvas.width, canvas.height, amount);

    const buffer = await canvas.encode("png");
    
    await conn.sendFile(m.chat, buffer, 'darkness.png', `🌙 Efek darkness diterapkan (amount: ${amount})`, m);

    await reactMsg(m, sock, "✅");
  } catch (error) { globalThis.__xoriznCatch?.(error);
    await reactMsg(m, sock, "☢");
    m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
