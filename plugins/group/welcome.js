// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/welcome.js -> plugins/group/welcome.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/group/welcome.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - sendWelcomeMessage + buildWelcomeMessage + resolvePlaceholders DIBUANG:
//   butuh shim xorizn-lid / xorizn-welcome-card / xorizn-asset-manager /
//   xorizn-context yang tidak ada, dan TIDAK ADA pemanggilnya di bot ini.
//   Yang dipasang hanya handler on/off (perintah .welcome / .wc).
// - m.react tidak ada di target -> m.react?.(...); m.isOwner tidak ada di m
//   target -> isOwner dari ctx dispatcher; m.command tidak ada di m target
//   -> command dari ctx; sock.groupFetchAllParticipating tidak ada di
//   LegacyClient -> socket Baileys mentah (sock.sock).
// CATATAN FUNGSIONAL: handler ini menyetel chats[].welcome lewat shim
// xorizn-database (memetakan ke global.db.data.chats). Pesan sambutan LOKAL
// digerakkan handler.js participantsUpdate yang membaca chats[].welcome
// (+ sWelcome via .setwelcome), jadi .welcome on/off ini EFEKTIF di bot ini
// (berbeda dengan .goodbye yang flag-nya belum dibaca handler lokal).
const config = require('../../lib/xorizn/nimbus-config.js');
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const te = require('../../lib/xorizn/xorizn-error.js');
const pluginConfig = {
  name: "welcome",
  alias: ["wc", "wel"],
  category: "group",
  description: "Mengatur welcome message untuk grup",
  usage: ".welcome <on/off>",
  example: ".welcome on",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  isAdmin: true,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};
async function handler(m, { sock, isOwner, command }) {
  const db = getDatabase();
  const args = m.args || [];
  const sub = args[0]?.toLowerCase();
  const sub2 = args[1]?.toLowerCase();
  const groupData = db.getGroup(m.chat) || {};
  const currentStatus = groupData.welcome === true;
  const raw = (sock && sock.sock) || sock;
  if (sub === "on" && sub2 === "all") {
    if (!isOwner) {
      return m.reply(config.messages.ownerOnly);
    }
    m.react?.("🕕");
    try {
      const groups = await raw.groupFetchAllParticipating();
      const groupIds = Object.keys(groups);
      let count = 0;
      for (const groupId of groupIds) {
        db.setGroup(groupId, { welcome: true });
        count++;
      }
      m.react?.("✅");
      return m.reply(
        `✅ *ᴡᴇʟᴄᴏᴍᴇ ɢʟᴏʙᴀʟ ᴏɴ*\n\n` +
        `> Welcome diaktifkan di *${count}* grup!`,
      );
    } catch (err) {
      m.react?.("☢");
      return m.reply(te(m.prefix, command, m.pushName));
    }
  }
  if (sub === "off" && sub2 === "all") {
    if (!isOwner) {
      return m.reply(config.messages.ownerOnly);
    }
    m.react?.("🕕");
    try {
      const groups = await raw.groupFetchAllParticipating();
      const groupIds = Object.keys(groups);
      let count = 0;
      for (const groupId of groupIds) {
        db.setGroup(groupId, { welcome: false });
        count++;
      }
      m.react?.("✅");
      return m.reply(
        `❌ *ᴡᴇʟᴄᴏᴍᴇ ɢʟᴏʙᴀʟ ᴏꜰꜰ*\n\n` +
        `> Welcome dinonaktifkan di *${count}* grup!`,
      );
    } catch (err) {
      m.react?.("☢");
      return m.reply(te(m.prefix, command, m.pushName));
    }
  }
  if (sub === "on") {
    if (currentStatus) {
      return m.reply(
        `⚠️ *ᴡᴇʟᴄᴏᴍᴇ ᴀʟʀᴇᴀᴅʏ ᴀᴄᴛɪᴠᴇ*\n\n` +
        `> Status: *✅ ON*\n` +
        `> Welcome sudah aktif di grup ini.\n\n` +
        `_Gunakan \`${m.prefix}welcome off\` untuk menonaktifkan._`,
      );
    }
    db.setGroup(m.chat, { welcome: true });
    return m.reply(
      `✅ *ᴡᴇʟᴄᴏᴍᴇ ᴀᴋᴛɪꜰ*\n\n` +
      `> Welcome message berhasil diaktifkan!\n` +
      `> Member baru akan disambut otomatis.\n\n` +
      `_Gunakan \`${m.prefix}setwelcome\` untuk custom pesan._`,
    );
  }
  if (sub === "off") {
    if (!currentStatus) {
      return m.reply(
        `⚠️ *ᴡᴇʟᴄᴏᴍᴇ ᴀʟʀᴇᴀᴅʏ ɪɴᴀᴄᴛɪᴠᴇ*\n\n` +
        `> Status: *❌ OFF*\n` +
        `> Welcome sudah nonaktif di grup ini.\n\n` +
        `_Gunakan \`${m.prefix}welcome on\` untuk mengaktifkan._`,
      );
    }
    db.setGroup(m.chat, { welcome: false });
    return m.reply(
      `❌ *ᴡᴇʟᴄᴏᴍᴇ ɴᴏɴᴀᴋᴛɪꜰ*\n\n` +
      `> Welcome message berhasil dinonaktifkan.\n` +
      `> Member baru tidak akan disambut.`,
    );
  }
  m.reply(
    `👋 *ᴡᴇʟᴄᴏᴍᴇ sᴇᴛᴛɪɴɢs*\n\n` +
    `> Status: *${currentStatus ? "✅ ON" : "❌ OFF"}*\n\n` +
    `\`\`\`━━━ ᴘɪʟɪʜᴀɴ ━━━\`\`\`\n` +
    `> \`${m.prefix}welcome on\` → Aktifkan\n` +
    `> \`${m.prefix}welcome off\` → Nonaktifkan\n` +
    `> \`${m.prefix}welcome on all\` → Global ON (owner)\n` +
    `> \`${m.prefix}welcome off all\` → Global OFF (owner)\n` +
    `> \`${m.prefix}setwelcome\` → Custom pesan\n` +
    `> \`${m.prefix}resetwelcome\` → Reset default`,
  );
}

module.exports = wrapRichbot(pluginConfig, handler);
