// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/tools/ipwho.js -> plugins/tools/ipwho.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch A 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchA.md).
// Dipangkas: alias 'ip' (sudah dipakai RYO-YAMADA-MD/plugins/tools/ip.js, Stage 13 Batch D).
// Dilepas: config.js + xorizn-error.js + xorizn-context.js sumber (tidak ada di target).
// sendToolsPreview -> m.reply(text); te(...) -> pesan error polos; hapus baris __xoriznCatch; m.react -> m.react?.
const pluginConfig = {
  name: "ipwho",
  alias: ["iplookup", "ipinfo", "ipl"],
  category: "tools",
  description: "Lookup informasi IP address",
  usage: ".ipwho <ip>",
  example: ".ipwho 8.8.8.8",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const ip = m.args?.[0];

  if (!ip) {
    return m.reply(
      `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
        `> \`${m.prefix}ipwho <ip>\`\n\n` +
        `> Contoh:\n` +
        `> \`${m.prefix}ipwho 8.8.8.8\``,
    );
  }

  const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (!ipRegex.test(ip)) {
    return m.reply(`❌ *ғᴏʀᴍᴀᴛ ᴛɪᴅᴀᴋ ᴠᴀʟɪᴅ*\n\n> Contoh: \`8.8.8.8\``);
  }

  await m.react?.("🕕");
  await m.reply(`🕕 *ᴍᴇɴᴄᴀʀɪ ɪɴꜰᴏ ɪᴘ...*`);

  try {
    const res = await fetch(`https://ipwho.is/${ip}`);
    const data = await res.json();

    if (!data.success) {
      await m.react?.("❌");
      return m.reply(`❌ *ɪᴘ ᴛɪᴅᴀᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ*\n\n> IP ${ip} tidak valid`);
    }

    if (data.latitude && data.longitude) {
      await sock.sendMessage(
        m.chat,
        {
          location: {
            degreesLatitude: data.latitude,
            degreesLongitude: data.longitude,
          },
        },
        { quoted: m },
      );
    }

    const text =
      `🌐 *ɪᴘ ʟᴏᴏᴋᴜᴘ*\n\n` +
      `╭┈┈⬡「 📍 *ʟᴏᴋᴀsɪ* 」\n` +
      `┃ 🔢 IP: ${data.ip}\n` +
      `┃ 🌍 Country: ${data.country} ${data.country_code}\n` +
      `┃ 🏙️ City: ${data.city || "-"}\n` +
      `┃ 📍 Region: ${data.region || "-"}\n` +
      `┃ 🌐 Continent: ${data.continent || "-"}\n` +
      `┃ 📮 Postal: ${data.postal || "-"}\n` +
      `┃ ⏰ Timezone: ${data.timezone?.id || "-"}\n` +
      `╰┈┈┈┈┈┈┈┈⬡\n\n` +
      `╭┈┈⬡「 🔌 *ᴋᴏɴᴇᴋsɪ* 」\n` +
      `┃ 🏢 ISP: ${data.connection?.isp || "-"}\n` +
      `┃ 🌐 ORG: ${data.connection?.org || "-"}\n` +
      `┃ 📡 ASN: ${data.connection?.asn || "-"}\n` +
      `╰┈┈┈┈┈┈┈┈⬡\n\n` +
      `╭┈┈⬡「 🛡️ *sᴇᴄᴜʀɪᴛʏ* 」\n` +
      `┃ 🔒 VPN: ${data.security?.vpn ? "✅ Yes" : "❌ No"}\n` +
      `┃ 🌐 Proxy: ${data.security?.proxy ? "✅ Yes" : "❌ No"}\n` +
      `┃ 🤖 Tor: ${data.security?.tor ? "✅ Yes" : "❌ No"}\n` +
      `╰┈┈┈┈┈┈┈┈⬡`;

    await m.react?.("✅");
    await m.reply(text);
  } catch (e) {
    await m.react?.("☢");
    m.reply('❌ Gagal lookup IP. Coba lagi nanti.');
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
