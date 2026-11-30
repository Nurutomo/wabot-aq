// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/p302.js -> plugins/canvas/p302.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] p302 — xorizn-bot src/engine/nimbus/plugins/canvas/p302.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas } = require('@napi-rs/canvas');

const pluginConfig = {
  name: "p302",
  alias: ["p302"],
  category: "canvas",
  description: "Buat logo 3D metal (p302)",
  usage: ".p302 <teks>",
  example: ".p302 Fauzan",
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

  let text = m.text?.trim();

  if (!text) {
    return m.reply(`⚠️ Harap masukkan teksnya!\nContoh: \`${m.prefix}${m.command} Fauzan\``);
  }

  await react("🕕");

  try {
    text = text.toUpperCase();

    const width = 1200;
    const height = 600;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    const bgGradient = ctx.createLinearGradient(0, 0, 0, height);
    bgGradient.addColorStop(0, "#0b1220");
    bgGradient.addColorStop(0.5, "#000000");
    bgGradient.addColorStop(1, "#111827");
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let fontSize = 320;
    const maxWidth = width * 0.95;

    ctx.font = `bold ${fontSize}px sans-serif`;
    let textWidth = ctx.measureText(text).width;

    if (textWidth > maxWidth) {
      fontSize = Math.floor(fontSize * (maxWidth / textWidth));
    }

    ctx.font = `bold ${fontSize}px sans-serif`;

    const x = width / 2;
    const y = height / 2;

    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 30;
    ctx.fillStyle = "#000000";
    ctx.fillText(text, x, y + 25);

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const metal = ctx.createLinearGradient(0, y - fontSize, 0, y + fontSize);
    metal.addColorStop(0, "#ffffff");
    metal.addColorStop(0.2, "#e5e7eb");
    metal.addColorStop(0.5, "#9ca3af");
    metal.addColorStop(0.8, "#e5e7eb");
    metal.addColorStop(1, "#ffffff");

    ctx.fillStyle = metal;
    ctx.fillText(text, x, y);

    ctx.lineWidth = fontSize * 0.05;
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.strokeText(text, x, y);

    const buffer = await canvas.encode("png");
    
    await conn.sendFile(m.chat, buffer, 'p302.png', "✨ Logo p302 berhasil dibuat!", m);

    await react("✅");
  } catch (error) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
