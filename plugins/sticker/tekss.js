// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/orbit/plugins/sticker/tekss.js -> plugins/sticker/tekss.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] tekss — xorizn-bot src/engine/orbit/plugins/sticker/tekss.js (ISC).
// Adaptasi dari sumber:
// - 'config.js' xorizn + 'src/lib/orbit-error.js' (te) tidak ada di target -> pack/author
//   dari 'global.packname'/'global.author' target; pesan error literal.
// - 'sock.sendImageAsSticker' tidak ada di LegacyClient -> unduh gambar brat (nexray,
//   terverifikasi HTTP 200 dari VPS) lalu 'lib/sticker.js' target + 'conn.sendFile' webp.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - penangkap error global sumber DIBUANG (bukan bagian target).
const stickerLib = require('../../lib/sticker.js');

const pluginConfig = {
  name: "tekss",
  alias: ["tekssticker", "stikerteks", "teks", "sks"],
  category: "sticker",
  description: "Membuat sticker Brat dari teks",
  usage: ".tekss <text>",
  example: ".tekss Hai semua",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const text = (m.args || []).join(" ").trim();

  if (!text) {
    return m.reply(
      `🖼️ *TEKSS STICKER*\n\n` +
      `Masukkan teks yang ingin dibuat menjadi sticker.\n\n` +
      `Contoh:\n` +
      `\`${m.prefix}tekss Hai semua\``
    );
  }

  await react("🕕");

  try {
    const url =
      `https://api.nexray.eu.cc/maker/brat?text=${encodeURIComponent(text)}`;

    const res = await fetch(url);
    if (!res.ok) throw new Error('API Nexray error: ' + res.status);
    const imgBuffer = Buffer.from(await res.arrayBuffer());

    const stiker = await stickerLib.sticker(
      imgBuffer,
      false,
      global.packname || 'wabot-aq',
      global.author || 'Nurutomo'
    );
    if (!stiker) throw new Error('Gagal membuat sticker.');

    await conn.sendFile(m.chat, stiker, 'sticker.webp', '', m);

    await react("✅");
  } catch (error) {
    console.error("ERROR TEKSS:", error);
    await react("❌");
    return m.reply('❌ Gagal membuat sticker teks. Coba lagi nanti.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
