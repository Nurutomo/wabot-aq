// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/bcpc.js -> plugins/owner/bcpc.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch A (2026-11-29) dari xorizn-bot
// src/engine/nimbus/plugins/owner/bcpc.js — broadcast pesan ke semua private chat.
// Perubahan vs sumber (agar jalan di target wabot-aq):
// - `db.setting("jedaBcpc")` DIBUANG: shim xorizn-database target tidak punya
//   `.setting()`; jeda tetap 5000 ms (konstanta BCPC_JEDA_MS).
// - `m.react(...)` DIBUANG: target tidak punya m.react.
// - `sock.store.{chats,messages,contacts}` + `decodeAndNormalize` (lib
//   xorizn-lid.js tidak ada) DIBUANG; daftar kontak diambil dari
//   `sock.chats.all()` (ChatStore target) + kunci `global.db.data.users`
//   (semua nomor yang pernah chat dengan bot), didedup, nomor bot dikecualikan.
// - `sock.sendMedia`/`sock.sendText` (tidak ada di LegacyClient) diganti
//   `sock.sendMessage` (teks) / `sock.sendFile` (media).
// - `m.fullArgs` diganti `text` dari ctx dispatcher (bridge sudah memetakan
//   m.text ke teks argumen).
// - Status dikirim via `m.reply` (bukan sendMessage + contextInfo —
//   buildContent target membuang contextInfo pada pesan teks).
// - `global.statusBcpc` dipertahankan sebagai penjaga broadcast ganda; tidak
//   ada perintah `.stopbcpc` di batch ini, jadi broadcast yang sedang jalan
//   hanya berhenti bila proses selesai/error (flag dibersihkan di finally).
// Owner-only via bridge (pluginConfig.isOwner -> wrapped.owner), ditegakkan
// handler.js lewat lib/permission.js checkAccess.
const config = require('../../lib/xorizn/nimbus-config.js');

const pluginConfig = {
  name: "bcpc",
  alias: ["broadcastpc", "bcprivate", "bpc", "bcp"],
  category: "owner",
  description: "Broadcast pesan ke semua kontak private chat",
  usage: ".bcpc <pesan>",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 0,
  isEnabled: true,
};

const BCPC_JEDA_MS = 5000;

function getBcContextInfo() {
  const saluranId = config.saluran?.id || "";
  const saluranName = config.saluran?.name || config.bot?.name || "";
  const ctx = {
    forwardingScore: 1,
    isForwarded: true,
  };
  if (saluranId && saluranId !== "-@newsletter") {
    ctx.forwardedNewsletterMessageInfo = {
      newsletterJid: saluranId,
      newsletterName: saluranName,
      serverMessageId: Math.floor(Math.random() * 1000) + 1,
    };
  }
  return ctx;
}

async function handler(m, { sock, text }) {
  const input = String(text || "").trim();

  if (!input) {
    return m.reply(
      `📱 *BROADCAST PRIVATE CHAT*\n\n` +
        `Jeda: ${BCPC_JEDA_MS}ms (${(BCPC_JEDA_MS / 1000).toFixed(1)}s)\n\n` +
        `*PENGGUNAAN:*\n` +
        `• \`${m.prefix}bcpc <pesan>\` — Kirim ke semua kontak\n` +
        `• \`${m.prefix}bcpc (reply media)\` — Kirim dengan media\n\n` +
        `⚠️ *Peringatan:* Bot akan mengirim pesan ke semua kontak yang tersimpan!\n\n` +
        `ℹ️ *Note:* Kontak hanya terdeteksi jika mereka sudah pernah mengirim pesan ke bot. Kontak yang hanya disimpan tapi belum pernah chat tidak akan muncul.`,
    );
  }

  if (global.statusBcpc) {
    return m.reply(
      `❌ Broadcast private sedang berjalan.`,
    );
  }

  try {
    let mediaBuffer = null;
    let mediaType = null;
    const qmsg = m.quoted || m;
    const qtype = qmsg.mtype || "";

    if (qtype === "imageMessage" || qtype === "videoMessage") {
      try {
        mediaBuffer = await qmsg.download();
        mediaType = qtype === "imageMessage" ? "image" : "video";
      } catch {}
    }

    // Kumpulkan JID private: ChatStore target + database users.
    const privateJids = new Set();
    const botNum = String(
      (sock.user && sock.user.jid) ||
        (global.conn && global.conn.user && global.conn.user.jid) ||
        "",
    )
      .split("@")[0]
      .split(":")[0];
    const addJid = (jid) => {
      if (!jid || typeof jid !== "string") return;
      if (!jid.endsWith("@s.whatsapp.net")) return;
      const num = jid.split("@")[0];
      if (!num || num === botNum) return;
      privateJids.add(jid);
    };
    try {
      const chats = typeof sock.chats?.all === "function" ? sock.chats.all() : [];
      for (const c of chats) addJid(c && c.jid);
    } catch {}
    try {
      const users = (global.db && global.db.data && global.db.data.users) || {};
      for (const key of Object.keys(users)) {
        addJid(String(key).split("@")[0] + "@s.whatsapp.net");
      }
    } catch {}

    if (privateJids.size === 0) {
      return m.reply(
        "❌ Tidak ada kontak ditemukan.\n\nPastikan bot sudah pernah menerima pesan dari kontak tersebut.",
      );
    }

    const filtered = [...privateJids];

    await m.reply(
      `📱 *ʙʀᴏᴀᴅᴄᴀsᴛ ᴘʀɪᴠᴀᴛᴇ*\n\n` +
        `╭┈┈⬡「 📋 *ᴅᴇᴛᴀɪʟ* 」\n` +
        `┃ 📝 ᴘᴇsᴀɴ: \`${input.substring(0, 50)}${input.length > 50 ? "..." : ""}\`\n` +
        `┃ 📷 ᴍᴇᴅɪᴀ: \`${mediaBuffer ? mediaType : "Tidak"}\`\n` +
        `┃ 👥 ᴛᴀʀɢᴇᴛ: \`${filtered.length}\` kontak\n` +
        `┃ ⏱️ ᴊᴇᴅᴀ: \`${BCPC_JEDA_MS}ms\`\n` +
        `┃ 📊 ᴇsᴛɪᴍᴀsɪ: \`${Math.ceil((filtered.length * BCPC_JEDA_MS) / 60000)} menit\`\n` +
        `╰┈┈⬡\n\n` +
        `> Memulai broadcast...`,
    );

    global.statusBcpc = true;
    let success = 0;
    let failed = 0;

    for (const jid of filtered) {
      if (global.stopBcpc) {
        delete global.stopBcpc;
        break;
      }
      try {
        if (mediaBuffer) {
          await sock.sendFile(
            jid,
            mediaBuffer,
            mediaType === "image" ? "bcpc.jpg" : "bcpc.mp4",
            input,
          );
        } else {
          await sock.sendMessage(jid, { text: input });
        }
        success++;
      } catch {
        failed++;
      }
      await new Promise((r) => setTimeout(r, BCPC_JEDA_MS));
    }

    delete global.statusBcpc;

    await m.reply(
      `✅ *ʙʀᴏᴀᴅᴄᴀsᴛ ᴘʀɪᴠᴀᴛᴇ sᴇʟᴇsᴀɪ*\n\n` +
        `╭┈┈⬡「 📊 *ʜᴀsɪʟ* 」\n` +
        `┃ ✅ ʙᴇʀʜᴀsɪʟ: \`${success}\`\n` +
        `┃ ❌ ɢᴀɢᴀʟ: \`${failed}\`\n` +
        `┃ 📊 ᴛᴏᴛᴀʟ: \`${filtered.length}\`\n` +
        `╰┈┈⬡`,
    );
  } catch (e) {
    delete global.statusBcpc;
    await m.reply("Gagal: " + (e && e.message ? e.message : e));
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
