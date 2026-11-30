// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/fakewa.js -> plugins/canvas/fakewa.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] fakewa — xorizn-bot src/engine/nimbus/plugins/canvas/fakewa.js (ISC).
// Adaptasi dari sumber:
// - Unduh media: impor 'src/lib/baileys.js' sumber tidak ada di target ->
//   'm.quoted.download()'/'m.download()' + cek 'mtype' target ('imageMessage').
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Impor 'src/lib/xorizn-error.js' (te) + penangkap error global sumber DIBUANG.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: "fakewa",
  alias: [],
  category: "canvas",
  description: "Bikin profil WA palsu",
  usage: ".fakewa <nama>|<nomor>|[status] (reply/kirim foto)",
  example: ".fakewa Fauzan|08123456789|Sibuk",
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
    return m.reply(`⚠️ Harap masukkan nama dan nomor!\nContoh: \`${m.prefix}${m.command} Fauzan|08123456789|Sibuk\``);
  }

  const parts = input.split("|");
  const nama = parts[0]?.trim();
  let nomor = parts[1]?.trim();
  const status = parts[2]?.trim() || "Busy";

  if (!nama || !nomor) {
    return m.reply(`⚠️ Parameter 'nama' dan 'nomor' diperlukan`);
  }

  if (nomor.startsWith("08")) nomor = "62" + nomor.slice(1);

  let media = null;
  const isQuotedImage = m.quoted && m.quoted.mtype === "imageMessage";
  const isImage = m.mtype === "imageMessage";

  if (!isImage && !isQuotedImage) {
    return m.reply(`⚠️ Harap kirim atau reply foto dengan perintah \`${m.prefix}${m.command} <nama>|<nomor>|[status]\``);
  }

  await react("🕕");
  
  try {
    try { media = isQuotedImage ? await m.quoted.download() : await m.download(); } catch (e) { media = null; }
    if (!media) throw new Error("Gagal membaca media");

    const bgUrl = "https://raw.githubusercontent.com/kayzzaoshi-code/Uploader/main/file_1772230249397.jpeg";
    const bgBuffer = await axios.get(bgUrl, { responseType: "arraybuffer" }).then(r => r.data);

    const avatar = await loadImage(media);
    const background = await loadImage(Buffer.from(bgBuffer));

    const canvas = createCanvas(background.width, background.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(background, 0, 0);

    const avatarSize = 350;
    const avatarX = (canvas.width - avatarSize) / 2;
    const avatarY = 163;
    
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    
    const minSide = Math.min(avatar.width, avatar.height);
    const cropX = (avatar.width - minSide) / 2;
    const cropY = (avatar.height - minSide) / 2;
    ctx.drawImage(avatar, cropX, cropY, minSide, minSide, avatarX, avatarY, avatarSize, avatarSize);
    ctx.restore();

    ctx.fillStyle = "#25D366";
    ctx.font = "25px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Edit", avatarX + avatarSize / 2, avatarY + avatarSize + 104);

    const startY = 760;
    const gapY = 150;
    ctx.textAlign = "left";
    ctx.font = "30px Arial";
    ctx.fillStyle = "#a7a4a4";
    ctx.fillText(nama, 165, startY + 25);
    ctx.fillText(status, 165, startY + gapY + 25);

    function formatNomor(n) {
      if (n.startsWith("62") && n.length >= 10) return `+62 ${n.slice(2,5)}-${n.slice(5,9)}-${n.slice(9)}`;
      else if (n.startsWith("+")) return n;
      else if (/^\d+$/.test(n)) return `+${n}`;
      else return n;
    }

    ctx.fillText(formatNomor(nomor), 165, startY + gapY * 2 + 25);
    ctx.fillStyle = "#25D366";
    ctx.fillText("Instagram", 165, startY + gapY * 3 + 26);

    const buffer = await canvas.encode("png");
    await conn.sendFile(m.chat, buffer, 'fakewa.png', "📱 *Fake WA*", m);
    await react("✅");

  } catch (err) { 
    await react("☢");
    m.reply('❌ Gagal membuat gambar. Coba lagi.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
