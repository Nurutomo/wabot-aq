// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/fakedev4.js -> plugins/canvas/fakedev4.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] fakedev4 — xorizn-bot src/engine/nimbus/plugins/canvas/fakedev4.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

// Fakedev4 mapping ke logika fakedev3 dengan badge warna sedikit berbeda / beda title.
const pluginConfig = {
  name: "fakedev4",
  alias: ["fa4"],
  category: "canvas",
  description: "Bikin gambar fakedev 4 dari fotomu",
  usage: ".fakedev4 <teks> (reply/kirim foto)",
  example: ".fakedev4 developer",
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
    return m.reply(`⚠️ Harap masukkan teksnya!\nContoh: \`${m.prefix}${m.command} Halo\``);
  }

  let media = null;
  const isQuotedImage = m.quoted && m.quoted.mtype === "imageMessage";
  const isImage = m.mtype === "imageMessage";

  if (!isImage && !isQuotedImage) {
    return m.reply(`⚠️ Harap kirim atau reply foto dengan perintah \`${m.prefix}${m.command} <teks>\``);
  }
  
  await react("🕕");
  
  try {
    try { media = isQuotedImage ? await m.quoted.download() : await m.download(); } catch (e) { media = null; }
    if (!media) throw new Error("Gagal membaca media");

    // Menggunakan template 3 tetapi caption berbeda, atau kita bisa menggunakan bg lain jika ada.
    const bgURL = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772226320613.jpeg";

    const bgRes = await axios.get(bgURL, { responseType: "arraybuffer" }).then(r => r.data);
    const userImage = await loadImage(media);
    const bgImg = await loadImage(Buffer.from(bgRes));

    const canvas = createCanvas(1080, 1080);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = 263;

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    
    const minSide = Math.min(userImage.width, userImage.height);
    const cropX = (userImage.width - minSide) / 2;
    const cropY = (userImage.height - minSide) / 2;
    
    ctx.drawImage(userImage, cropX, cropY, minSide, minSide, centerX - radius, centerY - radius, radius * 2, radius * 2);
    ctx.restore();

    ctx.strokeStyle = "#fff"; // border putih
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.font = "bold 72px 'Segoe UI', 'Arial Black', Arial";
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const arcSpan = Math.PI * 0.55;
    const textRadius = radius + 75;
    const chars = text.toUpperCase().split("");
    const n = chars.length;
    const angleIncrement = n > 1 ? arcSpan / (n - 1) : 0;
    const start = Math.PI / 2 + arcSpan / 2;

    for (let i = 0; i < n; i++) {
        const angle = start - i * angleIncrement;
        const x = centerX + Math.cos(angle) * textRadius;
        const y = centerY + Math.sin(angle) * textRadius;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle - Math.PI / 2);
        ctx.strokeStyle = "#ff0000"; // stroke merah
        ctx.lineWidth = 3;
        ctx.strokeText(chars[i], 0, 0);
        ctx.fillText(chars[i], 0, 0);
        ctx.restore();
    }

    ctx.restore();

    const buffer = await canvas.encode("png");
    await conn.sendFile(m.chat, buffer, 'fakedev4.png', "👨‍💻 *Fake Dev v4*", m);
    await react("✅");

  } catch (err) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
