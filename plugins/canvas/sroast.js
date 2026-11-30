// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/sroast.js -> plugins/canvas/sroast.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] sroast — xorizn-bot src/engine/nimbus/plugins/canvas/sroast.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
// - 'sock.sendImageAsSticker' tidak ada di LegacyClient -> 'lib/sticker.js'
//   target + 'conn.sendFile' webp (pola Stage 15 tekss.js).
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const stickerLib = require('../../lib/sticker.js');
const axios = require('axios');

const pluginConfig = {
  name: "sroast",
  alias: ["stickerroast", "sroast", "stit"],
  category: "canvas",
  description: "Buat stiker roast",
  usage: ".sroast <teks1> | <teks2> | <teks3>",
  example: ".sroast kamu | JELEK | banget",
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
    try {
        const fontBuffer = await axios.get("https://files.catbox.moe/8wqg77.ttf", { responseType: "arraybuffer" }).then(r => r.data);
        GlobalFonts.register(Buffer.from(fontBuffer), "ArialBoldSroast");
        isFontLoaded = true;
    } catch (e) { 
    }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? line + ' ' + words[i] : words[i];
    const { width } = ctx.measureText(testLine);
    if (width > maxWidth && line) {
      lines.push(line);
      line = words[i];
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

  await loadFont();
  const input = m.text?.trim();

  if (!input) {
    return m.reply(`⚠️ Harap masukkan teks!\nContoh: \`${m.prefix}${m.command} aku | JELEK | banget\``);
  }

  const parts = input.split('|').map(v => v.trim());
  const t1 = parts[0] || '-';
  const t2 = (parts[1] || '-').toUpperCase();
  const t3 = parts[2] || '-';

  await react("🕕");

  try {
    const width = 512;
    const height = 512;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    const marginXText = 70;
    const marginXTitle = 30;
    const maxWidthTop = width - marginXText * 2;
    const maxWidthTitle = width - marginXTitle * 2;
    const spacingAfterT1 = 14;
    const spacingAfterT2 = 18;

    const fontFace = isFontLoaded ? "ArialBoldSroast" : "sans-serif";

    ctx.font = `28px "${fontFace}"`;
    let lines1 = wrapText(ctx, t1, maxWidthTop);
    const heightT1 = lines1.length * 34;

    let fontSizeTitle = 60;
    ctx.font = `bold ${fontSizeTitle}px "${fontFace}"`;
    let lines2 = wrapText(ctx, t2, maxWidthTitle);
    const heightT2 = lines2.length * (fontSizeTitle + 6);

    ctx.font = `28px "${fontFace}"`;
    let lines3 = wrapText(ctx, t3, maxWidthTop);
    const heightT3 = lines3.length * 34;

    const totalHeight = heightT1 + spacingAfterT1 + heightT2 + spacingAfterT2 + heightT3;
    let y = (height - totalHeight) / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1E90FF';

    ctx.font = `28px "${fontFace}"`;
    for (const line of lines1) { ctx.fillText(line, marginXText, y); y += 34; }
    y += spacingAfterT1;

    ctx.font = `bold ${fontSizeTitle}px "${fontFace}"`;
    for (const line of lines2) { ctx.fillText(line, marginXTitle, y); y += fontSizeTitle + 6; }
    y += spacingAfterT2;

    ctx.font = `28px "${fontFace}"`;
    for (const line of lines3) { ctx.fillText(line, marginXText, y); y += 34; }

    const buffer = await canvas.encode("png");
    
    const stiker = await stickerLib.sticker(buffer, false, global.packname || 'wabot-aq', global.author || 'Nurutomo');
    if (!stiker) throw new Error('Gagal membuat stiker.');
    await conn.sendFile(m.chat, stiker, 'sticker.webp', '', m);

    await react("✅");
  } catch (error) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
