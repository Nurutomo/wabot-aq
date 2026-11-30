// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/main/hargabot.js -> plugins/main/hargabot.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/main/hargabot.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: impor te() default -> named; m.react -> helper react() via
// sock.sock mentah; branding ANITA/xorizn-bot -> wabot-aq. sethargabot tetap
// owner-only (isOwner dari ctx dispatcher). Tulis database/hargabot.json.
const fs = require('fs');
const path = require('path');
const { te } = require('../../lib/xorizn/zenith-error.js');

const dbFile = path.join(process.cwd(), "database", "hargabot.json");

function readDb() {
  try {
    if (fs.existsSync(dbFile)) {
      return JSON.parse(fs.readFileSync(dbFile, "utf-8"));
    }
  } catch (e) {}
  return { text: "" };
}

function writeDb(data) {
  try {
    const dir = path.dirname(dbFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
  } catch (e) {}
}

const pluginConfig = {
  name: "hargabot",
  alias: ["sethargabot", "hrgb", "sthr"],
  category: "main",
  description: "Menampilkan dan mengatur daftar harga sewa bot",
  usage: ".hargabot / .sethargabot <teks>",
  example: ".sethargabot 1 Hari = 1k",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, isOwner }) {
  const react = (emoji) => { try { const p = sock?.sock?.sendMessage?.(m.chat, { react: { text: emoji, key: m.key } }); if (p && typeof p.catch === 'function') p.catch(() => null); } catch {} };

  const fullText = (m.text || m.body || "").trim();
  const prefix = m.prefix || ".";

  // Cek kalau command-nya sethargabot
  if (/^[\/.!#]?sethargabot/i.test(m.command || fullText)) {
    // Proteksi khusus Owner
    const checkOwner = m.isOwner || isOwner;
    if (!checkOwner) {
      await react("❌");
      return m.reply("❌ Perintah ini *khusus untuk Owner Bot*!");
    }

    const newText = fullText.replace(/^[\/.!#]?sethargabot\s*/i, "").trim();
    if (!newText) {
      return m.reply(`❌ Masukkan teksnya juga!\nContoh: \`${prefix}sethargabot ⭐ PRICE LIST ⭐\n1 Hari -> Rp1.000\``);
    }

    writeDb({ text: newText });
    await react("✅");
    return m.reply(`✅ Daftar harga untuk *hargabot* berhasil diubah!`);
  }

  // --- MEMBER BIASA & OWNER BISA AKSES DENGAN COMMAND .hargabot ---
  await react("⭐");

  try {
    const db = readDb();
    let caption = db.text;

    if (!caption) {
      caption = 
        `⭐ *PRICE LIST SEWA BOT wabot-aq* ⭐\n\n` +
        `*1 Hari* ➔ *Rp1.000* ✨\n` +
        `*5 Hari* ➔ *Rp2.000* ✨\n` +
        `*10 Hari* ➔ *Rp3.000* ✨\n` +
        `*Permanen* ➔ *Rp5.000* ✨\n` +
        `*Permanen* ➔ *Rp10.000 FREE PREMIUM BOT* ✨\n\n` +
        `📌 *Minat? Chat .owner ya!*\n` +
        `Terima kasih telah menggunakan wabot-aq ❤️`;
    }

    await react("✅");
    return await sock.sendMessage(m.chat, {
      text: caption.trim()
    }, { quoted: m });

  } catch (error) {
    console.error("[Hargabot Error]:", error?.message);
    await react("☢");
    m.reply(te(m.prefix, m.command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
