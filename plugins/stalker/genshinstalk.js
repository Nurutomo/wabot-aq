// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/stalker/genshinstalk.js -> plugins/stalker/genshinstalk.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
const axios = require('axios');
const te = require('../../lib/xorizn/xorizn-error.js');
// [Fase 6 HOLD-key re-run 2026-11-29] Adaptasi target wabot-aq (Baileys 7 + LegacyClient).
// - 'm.react' tidak ada di target -> helper reactMsg via raw sock.
// - 'conn/sock.sendMessage' gaya Baileys -> raw sock ((c && c.sock) || c).
// - 'm.command' tidak ada di objek m target -> pakai ctx.command.
const rawSock = (c) => (c && c.sock) || c
async function reactMsg(m, conn, emoji) {
  try { const raw = rawSock(conn); if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}


const pluginConfig = {
  name: "genshinstalk",
  alias: ["genshin", "stalkgenshin", "gi", "gens", "gnsh", "stan"],
  category: "stalker",
  description: "Melihat informasi akun Genshin Impact berdasarkan UID.",
  usage: ".genshinstalk <uid>",
  example: ".genshinstalk 856012067",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, command }) {
  const uid = m.text?.trim() || m.args[0];

  if (!uid) {
    return m.reply("❌ *UID Genshin-nya mana nih?*\n\nKamu harus memasukkan UID pemain Genshin Impact yang ingin di-stalk. \n\nContoh: `.genshinstalk 856012067`");
  }

  await reactMsg(m, sock, "🕕");

  try {
    const res = await axios.get(`https://api.nexray.eu.cc/stalker/genshin?id=${uid}`, {
      timeout: 30000,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
      }
    });
    
    const data = res.data;

    if (!data.status || !data.result) {
      await reactMsg(m, sock, "❌");
      return m.reply(`⚠️ *Pencarian Gagal!*\n\nUID *${uid}* tidak ditemukan atau profilnya diprivat. Pastikan UID yang kamu masukkan sudah benar ya.`);
    }

    const r = data.result.player_info;
    const imageUrl = data.result.image_url;
    
    let caption = `🌟 *GENSHIN IMPACT STALK* 🌟\n\n`;
    caption += `Halo Traveler! Ini dia informasi akun untuk UID *${data.result.id}*:\n\n`;
    
    caption += `👤 *INFO PEMAIN*\n`;
    caption += `  - Nickname: *${r.nickname || "-"}*\n`;
    caption += `  - Adventure Rank (AR): ${r.level || "-"}\n`;
    caption += `  - World Level (WL): ${r.world_level || "-"}\n`;
    caption += `  - Signature: ${r.signature || "-"}\n\n`;
    
    caption += `🏆 *PENCAPAIAN*\n`;
    caption += `  - Total Achievement: ${r.achievements || "-"}\n`;
    caption += `  - Spiral Abyss: ${r.spiral_abyss || "Belum ada data"}\n`;
    if (r.theater) caption += `  - Imaginarium Theater: ${r.theater}\n`;
    if (r.stygian_onslaught) caption += `  - Stygian Onslaught: ${r.stygian_onslaught}\n`;
    caption += `\n`;
    
    caption += `Gimana, statnya bagus nggak? Pamerin ke teman-temanmu yuk! 🚀`;

    if (imageUrl) {
      await rawSock(sock).sendMessage(m.chat, {
        image: { url: imageUrl },
        caption: caption
      }, { quoted: m });
    } else {
      await m.reply(caption);
    }

    await reactMsg(m, sock, "✅");

  } catch (error) {
console.error("[Genshin Stalk]", error.message);
    await reactMsg(m, sock, "☢");
    m.reply("😔 *Terjadi masalah di sistem kami.* \n\nSistem gagal menarik data dari server Genshin Impact. Silakan coba beberapa saat lagi ya.");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
