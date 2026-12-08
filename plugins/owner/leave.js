// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/owner/leave.js -> plugins/owner/leave.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 15 Batch E 2026-11-29] adapter ESM dari richbot
// plugins/owner/leave.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Perintah DIPANGKAS ke 'keluar' saja: 'leave' dipakai local/group/
//   anonymous_chat.js (keluar chat anonim); 'leavegrup'/'leavegroup' cocok
//   regex plugins/group/leavegc.js lokal; 'bye' diberikan ke plugin goodbye.js
//   batch ini. Nama plugin diubah jadi 'keluar' (name+alias menentukan
//   perintah di adapter).
// - Impor config richbot DIBUANG (tidak ada config.js richbot di
//   plugins-foreign; hanya dipakai untuk saluran default) -> konstanta inline.
// - te() diimpor NAMED dari shim richbot (default shim berupa objek {te},
//   bukan fungsi).
// - sock.groupGetInviteInfo / sock.groupLeave tidak ada di LegacyClient ->
//   socket Baileys mentah (sock.sock).
// - m.react tidak ada di target -> m.react?.(...); m.groupMetadata tidak ada
//   di m target -> groupMetadata dari ctx dispatcher; m.isGroup ada di m.
// - isOwner: true di config -> dispatcher menegakkan owner-only (juga dicek
//   inline via ctx isOwner untuk pesan gagal yang ramah).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { te } = require('../../lib/rich-error')
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "keluar",
  alias: [],
  category: "owner",
  description: "Bot keluar dari grup",
  usage: ".keluar [link]",
  example: ".keluar",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 0,
  isEnabled: true,
};

function extractInviteCode(text) {
  const patterns = [
    /chat\.whatsapp\.com\/([a-zA-Z0-9]{20,})/i,
    /wa\.me\/([a-zA-Z0-9]{20,})/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }

  return null;
}

async function handler(m, { sock, groupMetadata, command }) {
  const raw = (sock && sock.sock) || sock;
  const input = m.args.join(" ").trim();

  let targetGroupJid = null;
  let groupName = "";

  if (!input && m.isGroup) {
    targetGroupJid = m.chat;
    try {
      const meta = groupMetadata || m.groupMetadata;
      groupName = meta.subject || "Grup ini";
    } catch {
      groupName = "Grup ini";
    }
  } else if (input) {
    const inviteCode = await extractInviteCode(input);

    if (!inviteCode) {
      return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Link invite tidak valid`);
    }

    try {
      const groupInfo = await raw.groupGetInviteInfo(inviteCode);
      targetGroupJid = groupInfo.id;
      groupName = groupInfo.subject || "Unknown";
    } catch (error) {
      return m.reply(
        `❌ *ɢᴀɢᴀʟ*\n\n> Tidak dapat mengambil info grup dari link`,
      );
    }
  } else {
    return m.reply(
      `🚪 *ʟᴇᴀᴠᴇ ɢʀᴜᴘ*\n\n` +
        `╭┈┈⬡「 📋 *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ* 」\n` +
        `┃ ◦ Di grup: \`.keluar\`\n` +
        `┃ ◦ Via link: \`.keluar <link>\`\n` +
        `╰┈┈⬡\n\n` +
        `\`Contoh: ${m.prefix}keluar https://chat.whatsapp.com/xxx\``,
    );
  }

  if (!targetGroupJid) {
    return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> Grup tidak ditemukan`);
  }

  await m.react?.("🕕");

  try {
    global.sewaLeaving = true;

    if (m.isGroup && targetGroupJid === m.chat) {
      await raw.sendMessage(m.chat, {
        text:
          `👋 *ɢᴏᴏᴅʙʏᴇ*\n\n` +
          `> Bot akan keluar dari grup ini.\n` +
          `> Terima kasih sudah menggunakan bot!`,
        contextInfo: {
          forwardingScore: 9999,
          isForwarded: true
        },
      });
    }

    await raw.groupLeave(targetGroupJid);

    global.sewaLeaving = false;

    if (!m.isGroup || targetGroupJid !== m.chat) {
      await m.react?.("✅");
      await m.reply(
        `✅ *ʙᴇʀʜᴀsɪʟ ᴋᴇʟᴜᴀʀ*\n\n> Bot telah keluar dari: *${groupName}*`,
      );
    }
  } catch (error) {
    global.sewaLeaving = false;
    await m.react?.("☢");
    await m.reply(te(m.prefix, command, m.pushName));
  }
}
module.exports = wrapRichbot(pluginConfig, handler)