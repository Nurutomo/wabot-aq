// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/goodbye.js -> plugins/group/goodbye.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/group/goodbye.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - sendGoodbyeMessage + buildGoodbyeMessage + resolvePlaceholders DIBUANG:
//   butuh shim xorizn-lid / xorizn-welcome-card / xorizn-asset-manager /
//   xorizn-context yang tidak ada, dan TIDAK ADA pemanggilnya di bot ini
//   (participantsUpdate lokal tidak memanggilnya). Yang dipasang hanya
//   handler on/off (perintah .goodbye).
// - Alias 'leave' DIPANGKAS: 'leave' dipakai local/group/anonymous_chat.js
//   (keluar chat anonim) dan nama plugin leave.js batch ini.
// - m.react tidak ada di target -> m.react?.(...); m.isOwner tidak ada di m
//   target -> isOwner dari ctx dispatcher; m.command tidak ada di m target
//   -> command dari ctx; sock.groupFetchAllParticipating tidak ada di
//   LegacyClient -> socket Baileys mentah (sock.sock).
// CATATAN FUNGSIONAL: .goodbye on/off hanya menyetel flag chats[].goodbye /
// leave. Pesan perpisahan LOKAL digerakkan handler.js participantsUpdate yang
// hanya membaca chats[].welcome (+ sBye via .setbye), jadi flag goodbye ini
// BELUM memicu pesan apa pun sampai participantsUpdate dihubungkan ke sini
// (keputusan koordinator; jangan samakan dengan .enable welcome).
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const te = require('../../lib/xorizn/xorizn-error.js');
const pluginConfig = {
  name: "goodbye",
  alias: ["bye", "good"],
  category: "group",
  description: "Mengatur goodbye message untuk grup",
  usage: ".goodbye <on/off>",
  example: ".goodbye on",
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
  const currentStatus = groupData.goodbye === true;
  const raw = (sock && sock.sock) || sock;
  if (sub === "on" && sub2 === "all") {
    if (!isOwner) {
      return m.reply(`❌ Hanya owner yang bisa menggunakan fitur ini!`);
    }
    m.react?.("🕕");
    try {
      const groups = await raw.groupFetchAllParticipating();
      const groupIds = Object.keys(groups);
      let count = 0;
      for (const groupId of groupIds) {
        db.setGroup(groupId, { goodbye: true, leave: true });
        count++;
      }
      m.react?.("✅");
      return m.reply(
        `✅ *ɢᴏᴏᴅʙʏᴇ ɢʟᴏʙᴀʟ ᴏɴ*\n\n` +
        `> Goodbye diaktifkan di *${count}* grup!`,
      );
    } catch (err) {
      m.react?.("☢");
      return m.reply(te(m.prefix, command, m.pushName));
    }
  }
  if (sub === "off" && sub2 === "all") {
    if (!isOwner) {
      return m.reply(`❌ Hanya owner yang bisa menggunakan fitur ini!`);
    }
    m.react?.("🕕");
    try {
      const groups = await raw.groupFetchAllParticipating();
      const groupIds = Object.keys(groups);
      let count = 0;
      for (const groupId of groupIds) {
        db.setGroup(groupId, { goodbye: false, leave: false });
        count++;
      }
      m.react?.("✅");
      return m.reply(
        `❌ *ɢᴏᴏᴅʙʏᴇ ɢʟᴏʙᴀʟ ᴏꜰꜰ*\n\n` +
        `> Goodbye dinonaktifkan di *${count}* grup!`,
      );
    } catch (err) {
      m.react?.("☢");
      return m.reply(te(m.prefix, command, m.pushName));
    }
  }
  if (sub === "on") {
    if (currentStatus) {
      return m.reply(
        `⚠️ *ɢᴏᴏᴅʙʏᴇ ᴀʟʀᴇᴀᴅʏ ᴀᴄᴛɪᴠᴇ*\n\n` +
        `> Status: *✅ ON*\n` +
        `> Goodbye sudah aktif di grup ini.\n\n` +
        `_Gunakan \`${m.prefix}goodbye off\` untuk menonaktifkan._`,
      );
    }
    db.setGroup(m.chat, { goodbye: true, leave: true });
    return m.reply(
      `✅ *ɢᴏᴏᴅʙʏᴇ ᴀᴋᴛɪꜰ*\n\n` +
      `> Goodbye message berhasil diaktifkan!\n` +
      `> Member yang keluar akan diberi pesan.\n\n` +
      `_Gunakan \`${m.prefix}setgoodbye\` untuk custom pesan._`,
    );
  }
  if (sub === "off") {
    if (!currentStatus) {
      return m.reply(
        `⚠️ *ɢᴏᴏᴅʙʏᴇ ᴀʟʀᴇᴀᴅʏ ɪɴᴀᴄᴛɪᴠᴇ*\n\n` +
        `> Status: *❌ OFF*\n` +
        `> Goodbye sudah nonaktif di grup ini.\n\n` +
        `_Gunakan \`${m.prefix}goodbye on\` untuk mengaktifkan._`,
      );
    }
    db.setGroup(m.chat, { goodbye: false, leave: false });
    return m.reply(
      `❌ *ɢᴏᴏᴅʙʏᴇ ɴᴏɴᴀᴋᴛɪꜰ*\n\n` +
      `> Goodbye message berhasil dinonaktifkan.\n` +
      `> Member yang keluar tidak akan diberi pesan.`,
    );
  }
  m.reply(
    `👋 *ɢᴏᴏᴅʙʏᴇ sᴇᴛᴛɪɴɢs*\n\n` +
    `> Status: *${currentStatus ? "✅ ON" : "❌ OFF"}*\n\n` +
    `\`\`\`━━━ ᴘɪʟɪʜᴀɴ ━━━\`\`\`\n` +
    `> \`${m.prefix}goodbye on\` → Aktifkan\n` +
    `> \`${m.prefix}goodbye off\` → Nonaktifkan\n` +
    `> \`${m.prefix}goodbye on all\` → Global ON (owner)\n` +
    `> \`${m.prefix}goodbye off all\` → Global OFF (owner)\n` +
    `> \`${m.prefix}setgoodbye\` → Custom pesan\n` +
    `> \`${m.prefix}resetgoodbye\` → Reset default`,
  );
}

module.exports = wrapRichbot(pluginConfig, handler);
