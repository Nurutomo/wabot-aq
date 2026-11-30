// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/main/gbbot.js -> plugins/main/gbbot.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch A (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Dipasang via adapter ESM (lib/plugin-compat.js).
// Patch lokal: impor te diubah ke named import (shim zenith-error target mengekspor
// default berupa objek {te}, lihat tod.js Stage 10); command diambil dari ctx dispatcher
// (m.command tidak ada di smsg target) sehingga .setgbbot bisa terdeteksi; branding
// 'Tendou deluxe' -> 'wabot-aq'; tautan channel sumber + kalimat paywall dihapus;
// bila link belum diatur, bot menjawab 'belum diatur' (bukan tautan sumber);
// m.react dijaga (m.react?.).
const fs = require('fs');
const path = require('path');
const { te } = require('../../lib/xorizn/zenith-error.js');

const dbFile = path.join(process.cwd(), "database", "gbbot.json");

function readDb() {
  try {
    if (fs.existsSync(dbFile)) {
      return JSON.parse(fs.readFileSync(dbFile, "utf-8"));
    }
  } catch (e) {}
  return { link: "" };
}

function writeDb(data) {
  try {
    const dir = path.dirname(dbFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
  } catch (e) {}
}

const pluginConfig = {
  name: "gbbot",
  alias: ["botgb", "officialgb", "grupbot", "gcbot", "setgbbot", "of", "grpb", "stgb"],
  category: "main",
  description: "Menampilkan dan mengatur link Grup Official Bot",
  usage: ".gbbot / .setgbbot <link>",
  example: ".setgbbot https://chat.whatsapp.com/xxxxxxxxxxxxxxxxxxxx",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, isOwner, command }) {
  const fullText = (m.text || m.body || "").trim();
  const prefix = m.prefix || ".";

  // Mode Pengaturan Link Khusus Owner (.setgbbot <link>)
  if ((command || '') === 'setgbbot') {
    const checkOwner = m.isOwner || isOwner;
    if (!checkOwner) {
      await m.react?.("❌");
      return m.reply("❌ Perintah ini *khusus untuk Owner Bot*!");
    }

    const newLink = fullText.trim();
    if (!newLink || !newLink.includes("chat.whatsapp.com")) {
      return m.reply(`❌ Masukkan link grup WhatsApp yang valid!\nContoh: \`${prefix}setgbbot https://chat.whatsapp.com/xxxx\``);
    }

    writeDb({ link: newLink });
    await m.react?.("✅");
    return m.reply(`✅ Link *gbbot* berhasil diperbarui!\n🔗 Link Baru: ${newLink}`);
  }

  // --- MODE TAMPILKAN UNTUK SEMUA USER (.gbbot) ---
  await m.react?.("🌐");

  try {
    const db = readDb();
    const groupLink = db.link || "";
    if (!groupLink) {
      return m.reply(`🌐 *OFFICIAL COMMUNITY*\n\nLink grup resmi bot belum diatur.\nOwner bisa mengaturnya dengan:\n\`.setgbbot <link grup WhatsApp>\``);
    }
    const pushName = m.pushName || "Kak";

    let caption = `╭───〔 🌐 *OFFICIAL COMMUNITY* 〕───\n`;
    caption += `├ 🤖 *Bot Name:* wabot-aq\n`;
    caption += `├ 📌 *Status:* Active & Official\n`;
    caption += `╰─────────────────────────\n\n`;
    caption += `Halo Kak *@${m.sender.split("@")[0]}* 👋\n\n`;
    caption += `Grup khusus bot wabot-aq\n\n`;
    caption += `🔗 *Group Link:*\n${groupLink}\n\n`;
    caption += `⚠️ *Catatan:* Ikuti aturan grup setelah bergabung.`;

    await m.react?.("✅");

    return await sock.sendMessage(m.chat, {
      text: caption.trim(),
      mentions: [m.sender]
    }, { quoted: m });

  } catch (error) {
    console.error("[GBBot Error]:", error?.message);
    await m.react?.("☢");
    m.reply(te(m.prefix, command || 'gbbot', m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
