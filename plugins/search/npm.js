// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/search/npm.js -> plugins/search/npm.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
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
  name: "npmfind",
  alias: ["npmf"], // trim: npm/npmsearch bentrok RTXZY tools-npm.js, npmjs bentrok RYO npmjs.js
  category: "search",
  description: "Search package di NPM registry",
  usage: ".npmfind <query>",
  example: ".npmfind axios",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { sock, command }) {
  const query = m.args?.join(" ");

  if (!query) {
    return m.reply(
      `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
        `> \`${m.prefix}npmfind <query>\`\n\n` +
        `> Contoh:\n` +
        `> \`${m.prefix}npmfind axios\``,
    );
  }

  await reactMsg(m, sock, "🕕");

  try {
    const res = await fetch(
      `https://registry.npmjs.com/-/v1/search?text=${encodeURIComponent(query)}&size=10`,
    );
    const data = await res.json();

    if (!data.objects || data.objects.length === 0) {
      await reactMsg(m, sock, "❌");
      return m.reply(
        `❌ *ᴛɪᴅᴀᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ*\n\n> Package "${query}" tidak ditemukan`,
      );
    }

    let text = `📦 *ɴᴘᴍ sᴇᴀʀᴄʜ*\n\n`;
    text += `> Query: \`${query}\`\n`;
    text += `> Found: ${data.total} packages\n\n`;

    data.objects.slice(0, 8).forEach((item, i) => {
      const pkg = item.package;
      const score = Math.round((item.score?.final || 0) * 100);

      text += `${i + 1}. *${pkg.name}*\n`;
      text += `> 📌 v${pkg.version}\n`;
      if (pkg.description) {
        text += `> 📝 ${pkg.description.slice(0, 50)}${pkg.description.length > 50 ? "..." : ""}\n`;
      }
      text += `> 🔗 ${pkg.links?.npm || "-"}\n`;
      if (pkg.author?.name) {
        text += `> 👤 ${pkg.author.name}\n`;
      }
      text += `> ⭐ Score: ${score}%`;
    });

    await reactMsg(m, sock, "✅");
    await m.reply(text);
  } catch (e) {
    await reactMsg(m, sock, "☢");
    m.reply(te(m.prefix || '.', command, m.pushName));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
