// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/stalker/pintereststalk.js -> plugins/stalker/pintereststalk.js.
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
  name: "pintereststalk",
  alias: ["pinterestid", "stalkpinterest", "stalkpin", "pink", "pid"],
  category: "stalker",
  description: "Melihat informasi lengkap akun Pinterest berdasarkan username.",
  usage: ".pintereststalk <username>",
  example: ".pintereststalk dims",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, command }) {
  const username = m.text?.trim() || m.args[0];

  if (!username) {
    return m.reply("❌ *Waduh, username Pinterest-nya belum dimasukkan!*\n\nKamu harus mengetikkan username Pinterest yang ingin di-stalk. \n\nContoh: `.pintereststalk dims`");
  }

  await reactMsg(m, sock, "🕕");

  try {
    const res = await axios.get(`https://api.nexray.eu.cc/stalker/pinterest?username=${encodeURIComponent(username)}`, {
      timeout: 30000,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
      }
    });
    
    const data = res.data;

    if (!data.status || !data.result) {
      await reactMsg(m, sock, "❌");
      return m.reply(`⚠️ *Pencarian Gagal!*\n\nUsername *${username}* tidak ditemukan di Pinterest. Pastikan penulisannya sudah benar ya.`);
    }

    const r = data.result;
    
    let caption = `📌 *PINTEREST STALK - PROFILE INFO* 📌\n\n`;
    caption += `Halo! Ini dia hasil pencarian profil untuk username *@${r.username}*:\n\n`;
    
    caption += `👤 *INFO PROFIL*\n`;
    caption += `  - Nama Lengkap: *${r.full_name || "-"}*\n`;
    caption += `  - Username: @${r.username}\n`;
    caption += `  - Bio: ${r.bio || "-"}\n`;
    caption += `  - Tipe Akun: ${r.account_type || "-"}\n`;
    caption += `  - Akun Dibuat: ${r.created_at || "-"}\n\n`;
    
    caption += `📊 *STATISTIK*\n`;
    caption += `  - Pengikut (Followers): ${r.stats?.followers || 0}\n`;
    caption += `  - Diikuti (Following): ${r.stats?.following || 0}\n`;
    caption += `  - Total Pin: ${r.stats?.pins || 0}\n`;
    caption += `  - Total Board: ${r.stats?.boards || 0}\n\n`;
    
    caption += `🔗 *LINK PROFIL*\n`;
    caption += `  - ${r.profile_url}\n\n`;

    caption += `Suka mengumpulkan inspirasi dari Pinterest ya? Pamerin ke temanmu yuk! 🚀`;

    const imageUrl = r.image?.original || r.image?.large || r.image?.medium || r.image?.small;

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
console.error("[Pinterest Stalk]", error.message);
    await reactMsg(m, sock, "☢");
    m.reply("😔 *Terjadi masalah di sistem kami.* \n\nSistem gagal menarik data dari server Pinterest. Silakan coba beberapa saat lagi ya.");
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
