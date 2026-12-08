// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/dellevel.js -> plugins/owner/dellevel.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch D (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/owner/dellevel.js. Dipasang via adapter ESM
// (lib/plugin-compat.js). Patch lokal: impor level dipetakan ke shim xorizn-level.js target; hapus m.react; m.reply 2-argumen +mentions -> 3-argumen.
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const { calculateLevel, getRole } = require('../../lib/xorizn/xorizn-level.js'); // [Batch D] shim target (Stage 10 Batch C), bukan ../user/level.js sumber yang tidak di-deploy

const EXP_PER_LEVEL = 10000;

const pluginConfig = {
  name: "dellevel",
  alias: ["kuranglevel", "removelevel", "dellvl", "dllv", "krng", "rmvl"],
  category: "owner",
  description: "Kurangi level user (via exp)",
  usage: ".dellevel <jumlah> @user",
  example: ".dellevel 5 @user",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

function extractTarget(m) {
  if (m.quoted) return m.quoted.sender;
  if (m.mentionedJid?.length) return m.mentionedJid[0];
  return null;
}

async function handler(m, { sock }) {
  const db = getDatabase();
  const args = m.args;

  const numArg = args.find((a) => !isNaN(a) && !a.startsWith("@"));
  let levels = parseInt(numArg) || 0;

  let targetJid = await extractTarget(m);

  if (!targetJid && levels > 0) {
    targetJid = m.sender;
  }

  if (!targetJid || levels <= 0) {
    return m.reply(
      `📊 *ᴅᴇʟ ʟᴇᴠᴇʟ*\n\n` +
        `╭┈┈⬡「 📋 *ᴜsᴀɢᴇ* 」\n` +
        `┃ > \`.dellevel <jumlah>\` - ke diri sendiri\n` +
        `┃ > \`.dellevel <jumlah> @user\` - ke orang lain\n` +
        `╰┈┈┈┈┈┈┈┈⬡\n\n` +
        `> Contoh: \`${m.prefix}dellevel 5\``,
    );
  }

  const user = db.getUser(targetJid) || db.setUser(targetJid);

  const oldLevel = calculateLevel(user.exp || 0);
  const expToRemove = levels * EXP_PER_LEVEL;
  user.exp = Math.max(0, (user.exp || 0) - expToRemove);
  const newLevel = calculateLevel(user.exp);

  db.save();

  await m.reply(
    `✅ *ʟᴇᴠᴇʟ ᴅɪᴋᴜʀᴀɴɢɪ*\n\n` +
      `╭┈┈⬡「 📋 *ᴅᴇᴛᴀɪʟ* 」\n` +
      `┃ 👤 User: @${targetJid.split("@")[0]}\n` +
      `┃ ➖ Kurang: *-${levels} Level*\n` +
      `┃ 🚄 Exp Removed: *-${expToRemove.toLocaleString("id-ID")}*\n` +
      `┃ 📊 Level: *${oldLevel} → ${newLevel}*\n` +
      `┃ ${getRole(newLevel)}\n` +
      `╰┈┈┈┈┈┈┈┈⬡`,
    m.chat, { mentions: [targetJid] },
  );
}

module.exports = wrapRichbot(pluginConfig, handler);
