// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/owner/channel-tools.js -> plugins/owner/channel-tools.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch A (2026-11-29) dari xorizn-bot
// src/engine/zenith/plugins/owner/channel-tools.js — follow/unfollow/rename
// channel (newsletter) WhatsApp.
// Perubahan vs sumber (agar jalan di target wabot-aq):
// - `m.command` tidak disediakan bridge adapter untuk modul {config, handler}
//   (hanya ctx 2nd-arg); perintah kini dibaca dari `command` ctx dispatcher
//   (`String(command || m.command || "")`).
// - `sock.newsletter*` tidak ada di LegacyClient; dipakai socket Baileys mentah
//   lewat `sock.sock` (LegacyClient.sock), yang menyediakan newsletterFollow /
//   newsletterUnfollow / newsletterUpdateName / newsletterMetadata di
//   Baileys 7.0.0-rc14 (dicek di node_modules/baileys/lib/Socket/newsletter.js).
// - Tidak ada perubahan perilaku lain; bila method tidak tersedia, plugin
//   membalas pesan error yang jelas (sesuai sumber).
// Owner-only via bridge (pluginConfig.isOwner -> wrapped.owner), ditegakkan
// handler.js lewat lib/permission.js checkAccess.
const pluginConfig = {
  name: "followch",
  alias: ["followch", "unfollowch", "setnamech", "foll", "unfo", "seh"],
  category: "owner",
  description: "Manajemen channel/newsletter tambahan",
  usage: ".followch <channelJid> / .createch <nama>",
  example: ".followch CHANNEL_ID",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { sock, command }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'foll': 'followch', 'seh': 'setnamech', 'unfo': 'unfollowch' };
  command = _ALIASMAP[command] || command;
  let cmd = String(command || m.command || "").toLowerCase();
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  // Socket Baileys mentah (punya method newsletter*); LegacyClient tidak.
  const raw = (sock && sock.sock) || sock;
  try {
    if (cmd === "followch") {
      const id = String(m.args?.[0] || "").trim();
      if (!id) return m.reply(`Contoh: ${m.prefix}followch CHANNEL_ID`);
      if (typeof raw.newsletterFollow !== "function") return m.reply("❌ Baileys pada versi ini tidak menyediakan newsletterFollow.");
      await raw.newsletterFollow(id.includes("@newsletter") ? id : `${id}@newsletter`);
      return m.reply(`✅ Berhasil follow channel ${id}`);
    }

    if (cmd === "unfollowch") {
      const id = String(m.args?.[0] || "").trim();
      if (!id) return m.reply(`Contoh: ${m.prefix}unfollowch CHANNEL_ID`);
      if (typeof raw.newsletterUnfollow !== "function") return m.reply("❌ Baileys pada versi ini tidak menyediakan newsletterUnfollow.");
      await raw.newsletterUnfollow(id.includes("@newsletter") ? id : `${id}@newsletter`);
      return m.reply(`✅ Berhasil unfollow channel ${id}`);
    }

    if (cmd === "setnamech") {
      const rawText = String(m.args?.join(" ") || "").trim();
      if (!rawText) return m.reply(`Contoh: ${m.prefix}setnamech Nama Channel Baru\nAtau: ${m.prefix}setnamech 120363...@newsletter|Nama Channel Baru`);
      let channel = "";
      let name = rawText;
      if (rawText.includes("|")) [channel, name] = rawText.split("|", 2).map(v => v.trim());
      channel ||= m.chat?.endsWith("@newsletter") ? m.chat : null;
      if (!channel && raw.newsletterMetadata) channel = (await raw.newsletterMetadata("jid", m.chat))?.id;
      if (!channel) return m.reply("Masukkan ID/JID channel dengan format `channelJid|Nama Baru`.");
      if (typeof raw.newsletterUpdateName !== "function") return m.reply("❌ Baileys pada versi ini tidak menyediakan newsletterUpdateName.");
      await raw.newsletterUpdateName(channel, name);
      return m.reply(`✅ Nama channel berhasil diubah menjadi ${name}`);
    }

  } catch (e) {
    console.error(`[channel-tools-${cmd}]`, e?.message || e);
    return m.reply(`❌ Gagal menjalankan ${m.prefix}${cmd}: ${e?.message || e}`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
